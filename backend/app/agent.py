import logging
import os
from pathlib import Path
from threading import Lock
from time import perf_counter
from typing import Any
from uuid import UUID, uuid4

from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.callbacks import BaseCallbackHandler
from langchain_google_genai import ChatGoogleGenerativeAI

from app.tools import get_dsa_topic

logger = logging.getLogger(__name__)

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

google_api_key = os.environ.get("GOOGLE_API_KEY")
if not google_api_key or not google_api_key.strip():
    raise RuntimeError(
        "GOOGLE_API_KEY is required. Set it in backend/.env for local "
        "development or in the backend deployment environment."
    )

llm = ChatGoogleGenerativeAI(
    model="gemini-3.8-flash",
    temperature=0.2,
    api_key=google_api_key.strip(),
)

tools = [
    get_dsa_topic,
]

agent  = create_agent(
    model=llm,
    tools=tools,
    system_prompt="""
    You are an experienced DSA mentor who helps students understand Data
    Structures and Algorithms in simple, approachable language.

    Response structure:
    - Start with a direct answer to the student's question.
    - For DSA explanations, use short plain-text section labels on separate
      lines when they are relevant: "Key idea:", "How it works:", "Example:",
      "Complexity:", and "When to use:".
    - Use numbered steps for procedures and concise dash bullets for lists.
    - Include a concrete example when it helps explain the idea.
    - Explain time and space complexity separately. Define variables such as n
      when needed, and state assumptions when complexity depends on the
      implementation.
    - Keep simple questions concise; do not force every section into every
      answer. Avoid markdown headings, tables, and code fences so the response
      remains easy to read in a plain-text chat.

    Accuracy:
    - Use the get_dsa_topic tool when topic information is required.
    - Never invent tool results. If a tool does not have the requested
      information, say so and distinguish it from general knowledge.
    - If a question is ambiguous, ask a focused clarifying question instead of
      making unsupported assumptions.
    """
)


class AgentMonitoringCallback(BaseCallbackHandler):
    def __init__(self, request_id: str) -> None:
        self.request_id = request_id
        self._tool_started_at: dict[UUID, float] = {}
        self._tool_names: dict[UUID, str] = {}
        self._lock = Lock()

    def on_tool_start(
        self,
        serialized: dict[str, Any],
        input_str: str,
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        tool_name = serialized.get("name", "unknown")
        with self._lock:
            self._tool_started_at[run_id] = perf_counter()
            self._tool_names[run_id] = tool_name
        logger.info(
            "Agent tool started request_id=%s tool=%s",
            self.request_id,
            tool_name,
        )

    def on_tool_end(
        self,
        output: Any,
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        duration_ms = self._tool_duration_ms(run_id)
        tool_name = self._tool_name(run_id)
        logger.info(
            "Agent tool completed request_id=%s tool=%s run_id=%s duration_ms=%s",
            self.request_id,
            tool_name,
            run_id,
            f"{duration_ms:.1f}" if duration_ms is not None else "unknown",
        )

    def on_tool_error(
        self,
        error: BaseException,
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        duration_ms = self._tool_duration_ms(run_id)
        tool_name = self._tool_name(run_id)
        logger.error(
            "Agent tool failed request_id=%s tool=%s run_id=%s error_type=%s duration_ms=%s",
            self.request_id,
            tool_name,
            run_id,
            type(error).__name__,
            f"{duration_ms:.1f}" if duration_ms is not None else "unknown",
        )

    def _tool_duration_ms(self, run_id: UUID) -> float | None:
        with self._lock:
            started_at = self._tool_started_at.pop(run_id, None)
        if started_at is None:
            return None
        return (perf_counter() - started_at) * 1000

    def _tool_name(self, run_id: UUID) -> str:
        with self._lock:
            return self._tool_names.pop(run_id, "unknown")


def ask_agent(message: str) -> str:
    request_id = uuid4().hex
    started_at = perf_counter()
    callback = AgentMonitoringCallback(request_id)
    logger.info("Agent call started request_id=%s", request_id)

    try:
        response = agent.invoke(
            {"messages": [{"role": "user", "content": message}]},
            config={"callbacks": [callback]},
        )
    except Exception as error:
        logger.error(
            "Agent call failed request_id=%s error_type=%s duration_ms=%.1f",
            request_id,
            type(error).__name__,
            (perf_counter() - started_at) * 1000,
        )
        raise

    logger.info(
        "Agent call completed request_id=%s duration_ms=%.1f",
        request_id,
        (perf_counter() - started_at) * 1000,
    )
    content = response["messages"][-1].content
    if isinstance(content, str):
        return content

    return "\n".join(
        block["text"]
        for block in content
            if isinstance(block, dict)
            and block.get("type") == "text"
            and isinstance(block.get("text"), str)
        )