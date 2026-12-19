"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import Link from "next/link";

type Message = {
  id: number;
  role: "user" | "assistant";
  content: string;
};

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") ??
  (process.env.NODE_ENV === "development" ? "http://localhost:8000" : "");
const TEST_INPUT_LIMIT = 2;
const TEST_INPUT_STORAGE_KEY = "dsa-mentor-test-inputs-used";

const suggestions = [
  {
    title: "Explain binary search",
    detail: "Walk through it with a simple example",
    prompt: "Explain binary search with a simple example and its time complexity.",
    icon: "⌕",
  },
  {
    title: "Understand linked lists",
    detail: "Learn the idea, operations, and tradeoffs",
    prompt: "Explain linked lists, their common operations, and their time complexity.",
    icon: "↗",
  },
  {
    title: "Get to know stacks",
    detail: "See how last-in, first-out works",
    prompt: "What is a stack? Explain LIFO with an example and its complexity.",
    icon: "▤",
  },
];

function isChatResponse(data: unknown): data is { response: string } {
  return (
    typeof data === "object" &&
    data !== null &&
    "response" in data &&
    typeof data.response === "string"
  );
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [requestErrorMessage, setRequestErrorMessage] = useState("");
  const [inputsUsed, setInputsUsed] = useState(0);
  const [limitReady, setLimitReady] = useState(false);
  const [limitStorageError, setLimitStorageError] = useState(false);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const nextMessageId = useRef(0);
  const requestInProgress = useRef(false);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isLoading, failedPrompt]);

  useEffect(() => {
    const readInputsUsed = () => {
      try {
        const storedValue = window.localStorage.getItem(TEST_INPUT_STORAGE_KEY);
        if (storedValue === null) {
          setInputsUsed(0);
        } else if (/^\d+$/.test(storedValue)) {
          setInputsUsed(Math.min(Number(storedValue), TEST_INPUT_LIMIT));
        } else {
          throw new Error("Stored test input count is invalid.");
        }
        setLimitStorageError(false);
      } catch {
        setLimitStorageError(true);
      } finally {
        setLimitReady(true);
      }
    };

    readInputsUsed();
    window.addEventListener("storage", readInputsUsed);
    return () => window.removeEventListener("storage", readInputsUsed);
  }, []);

  const requestAnswer = async (prompt: string) => {
    setIsLoading(true);
    setFailedPrompt(null);
    setRequestErrorMessage("");

    try {
      if (!API_BASE_URL) {
        throw new Error(
          "NEXT_PUBLIC_API_URL is not configured for this deployment.",
        );
      }

      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
      });

      if (!response.ok) {
        throw new Error(`The assistant returned HTTP ${response.status}.`);
      }

      const data: unknown = await response.json();
      if (!isChatResponse(data)) {
        throw new Error("The assistant returned an invalid response.");
      }

      setMessages((current) => [
        ...current,
        {
          id: nextMessageId.current++,
          role: "assistant",
          content: data.response,
        },
      ]);
    } catch (error) {
      setFailedPrompt(prompt);
      setRequestErrorMessage(
        error instanceof Error
          ? error.message
          : "The request failed unexpectedly.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async (prompt = draft, addUserMessage = true) => {
    const content = prompt.trim();
    if (
      !content ||
      isLoading ||
      requestInProgress.current ||
      !limitReady ||
      limitStorageError
    ) {
      return;
    }

    let updatedInputsUsed: number;
    try {
      const storedValue = window.localStorage.getItem(TEST_INPUT_STORAGE_KEY);
      const storedInputsUsed =
        storedValue === null
          ? 0
          : /^\d+$/.test(storedValue)
            ? Number(storedValue)
            : Number.NaN;
      if (!Number.isSafeInteger(storedInputsUsed) || storedInputsUsed < 0) {
        throw new Error("Stored test input count is invalid.");
      }
      if (storedInputsUsed >= TEST_INPUT_LIMIT) {
        setInputsUsed(TEST_INPUT_LIMIT);
        return;
      }

      updatedInputsUsed = storedInputsUsed + 1;
      window.localStorage.setItem(
        TEST_INPUT_STORAGE_KEY,
        String(updatedInputsUsed),
      );
    } catch {
      setLimitStorageError(true);
      return;
    }

    requestInProgress.current = true;
    setInputsUsed(updatedInputsUsed);
    if (addUserMessage) {
      setMessages((current) => [
        ...current,
        { id: nextMessageId.current++, role: "user", content },
      ]);
    }
    setDraft("");
    try {
      await requestAnswer(content);
    } finally {
      requestInProgress.current = false;
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void sendMessage();
    }
  };

  const startNewChat = () => {
    if (isLoading) return;
    setMessages([]);
    setDraft("");
    setFailedPrompt(null);
    setRequestErrorMessage("");
    nextMessageId.current = 0;
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="DSA Mentor home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M5 5.75A2.75 2.75 0 0 1 7.75 3H20v15H7.75A2.75 2.75 0 0 0 5 20.75v-15Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M5 6v14.75A2.25 2.25 0 0 1 7.25 18H20M9 7h7M9 10.5h7"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="brand-copy">
            <strong>DSA Mentor</strong>
            <small>Learn by understanding</small>
          </span>
        </Link>

        <button
          className="new-chat-button"
          type="button"
          onClick={startNewChat}
          disabled={isLoading}
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 4v12M4 10h12"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          New conversation
        </button>

        <div className="sidebar-section">
          <p className="sidebar-label">YOUR STUDY SPACE</p>
          <div className="sidebar-active">
            <span className="sidebar-active-dot" />
            Ask your mentor
          </div>
        </div>

        <div className="sidebar-section topic-section">
          <p className="sidebar-label">EXPLORE TOPICS</p>
          <button
            className="topic-link"
            type="button"
            onClick={() => setDraft("Help me understand arrays and when to use them.")}
          >
            <span className="topic-symbol topic-symbol-blue">[]</span>
            Arrays
          </button>
          <button
            className="topic-link"
            type="button"
            onClick={() => setDraft("Teach me the basics of trees and tree traversal.")}
          >
            <span className="topic-symbol topic-symbol-gold">⌘</span>
            Trees
          </button>
          <button
            className="topic-link"
            type="button"
            onClick={() => setDraft("Explain graph traversal, including BFS and DFS.")}
          >
            <span className="topic-symbol topic-symbol-violet">◇</span>
            Graphs
          </button>
          <button
            className="topic-link"
            type="button"
            onClick={() => setDraft("What is dynamic programming? Show me how to approach a problem.")}
          >
            <span className="topic-symbol topic-symbol-green">↗</span>
            Dynamic programming
          </button>
        </div>

        <div className="sidebar-note">
          <span className="note-icon" aria-hidden="true">✦</span>
          <div>
            <strong>Small steps add up</strong>
            <p>Ask questions, explore examples, and build your intuition.</p>
          </div>
        </div>

        <div className="sidebar-footer">
          <span className="status-dot" />
          Your personal DSA study companion
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>Mentor chat</strong>
          </div>
          <div className="topbar-right">
            <span className="model-indicator"><span /> AI tutor</span>
            <span className="topbar-divider" />
            <span className="topbar-caption">Made for curious minds</span>
          </div>
        </header>

        <section className="conversation" aria-live="polite">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-eyebrow">
                <span className="eyebrow-line" />
                YOUR DSA LEARNING SPACE
                <span className="eyebrow-line" />
              </div>
              <div className="welcome-icon" aria-hidden="true">
                <svg viewBox="0 0 48 48" fill="none">
                  <path
                    d="M10 10.5A5.5 5.5 0 0 1 15.5 5H40v30H15.5A5.5 5.5 0 0 0 10 40.5v-30Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M10 11v29.5a4.5 4.5 0 0 1 4.5-4.5H40M18 14h13M18 20h13"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="welcome-sparkle">✦</span>
              </div>
              <h1>
                Make sense of
                <br />
                <span>data structures.</span>
              </h1>
              <p className="welcome-description">
                Your patient DSA mentor is ready. Ask a question, explore a topic,
                or work through a tricky concept together.
              </p>

              <div className="suggestion-grid">
                {suggestions.map((suggestion) => (
                  <button
                    className="suggestion-card"
                    key={suggestion.title}
                    type="button"
                    disabled={
                      isLoading ||
                      !limitReady ||
                      limitStorageError ||
                      inputsUsed >= TEST_INPUT_LIMIT
                    }
                    onClick={() => void sendMessage(suggestion.prompt)}
                  >
                    <span className="suggestion-icon">{suggestion.icon}</span>
                    <span className="suggestion-copy">
                      <strong>{suggestion.title}</strong>
                      <small>{suggestion.detail}</small>
                    </span>
                    <svg className="suggestion-arrow" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                      <path
                        d="M4.5 10h11m-4.5-4.5L15.5 10 11 14.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list">
              {messages.map((message) => (
                <article className={`message-row ${message.role}`} key={message.id}>
                  <div className={`message-avatar ${message.role}`} aria-hidden="true">
                    {message.role === "assistant" ? (
                      <svg viewBox="0 0 24 24" fill="none">
                        <path
                          d="M12 3.5 14 9l5.5 2-5.5 2-2 5.5-2-5.5-5.5-2L10 9l2-5.5Z"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                        <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" fill="currentColor" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.6" />
                        <path
                          d="M5.5 20a6.5 6.5 0 0 1 13 0"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="message-content">
                    <div className="message-label">
                      {message.role === "assistant" ? "DSA Mentor" : "You"}
                    </div>
                    <p>{message.content}</p>
                  </div>
                </article>
              ))}

              {isLoading && (
                <div className="message-row assistant loading-row">
                  <div className="message-avatar assistant thinking-avatar" aria-hidden="true">
                    <span>✦</span>
                  </div>
                  <div className="message-content loading-content">
                    <div className="message-label">DSA Mentor</div>
                    <div className="thinking-status" role="status">
                      <span className="thinking-orb" aria-hidden="true">
                        <span />
                      </span>
                      <span className="thinking-copy">
                        <strong>Thinking it through</strong>
                        <small>Putting together a clear explanation</small>
                      </span>
                      <span className="thinking-dots" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {failedPrompt && (
                <div className="request-error" role="alert">
                  <div>
                    <strong>
                      {inputsUsed >= TEST_INPUT_LIMIT
                        ? "Testing limit reached"
                        : "Couldn’t reach your mentor"}
                    </strong>
                    <p>
                      {inputsUsed >= TEST_INPUT_LIMIT
                        ? "Both test inputs have been used in this browser."
                        : requestErrorMessage ||
                          "Check that the backend is running, then try again."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void sendMessage(failedPrompt, false)}
                    disabled={isLoading || inputsUsed >= TEST_INPUT_LIMIT}
                  >
                    Try again
                  </button>
                </div>
              )}
              {inputsUsed >= TEST_INPUT_LIMIT && !failedPrompt && (
                <div className="request-error limit-notice" role="status">
                  <div>
                    <strong>Testing limit reached</strong>
                    <p>Both test inputs have been used in this browser.</p>
                  </div>
                </div>
              )}
              <div ref={messageEndRef} />
            </div>
          )}

          {messages.length === 0 && <div ref={messageEndRef} />}
        </section>

        <footer className="composer-area">
          <form className="composer" onSubmit={handleSubmit}>
            <label className="sr-only" htmlFor="message-input">Ask your DSA question</label>
            <textarea
              id="message-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                inputsUsed >= TEST_INPUT_LIMIT
                  ? "Testing limit reached for this browser"
                  : "Ask anything about data structures or algorithms..."
              }
              rows={1}
              disabled={
                isLoading ||
                !limitReady ||
                limitStorageError ||
                inputsUsed >= TEST_INPUT_LIMIT
              }
            />
            <div className="composer-bottom">
              <span className="composer-hint">
                {limitStorageError ? (
                  "Enable browser storage to use the testing limit."
                ) : (
                  <>
                    {TEST_INPUT_LIMIT - inputsUsed} of {TEST_INPUT_LIMIT} test inputs remaining
                    {inputsUsed < TEST_INPUT_LIMIT && (
                      <>
                        <span className="hint-divider">·</span>
                        <kbd>Enter</kbd> to send
                        <span className="hint-divider">·</span>
                        <kbd>Shift + Enter</kbd> for a new line
                      </>
                    )}
                  </>
                )}
              </span>
              <button
                className="send-button"
                type="submit"
                disabled={
                  !draft.trim() ||
                  isLoading ||
                  !limitReady ||
                  limitStorageError ||
                  inputsUsed >= TEST_INPUT_LIMIT
                }
                aria-label="Send message"
              >
                {isLoading ? (
                  <span className="send-spinner" />
                ) : (
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path
                      d="M10 15.5v-11m-4.5 4.5L10 4.5l4.5 4.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </button>
            </div>
          </form>
          <p className="disclaimer">
            {limitStorageError
              ? "Browser storage is required to enforce the test input limit."
              : "Test mode: this browser can send two inputs total. The limit remains after refresh."}
          </p>
        </footer>
      </main>
    </div>
  );
}
