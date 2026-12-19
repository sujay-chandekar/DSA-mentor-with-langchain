
from langchain.tools import tool

DSA_TOPICS = {
    "binary search": {
        "description": "Binary search finds an element "
                       "in a sorted array by repeatedly "
                       "dividing the search space.",
        "time_complexity": "O(log n)",
        "space_complexity": "O(1)",
        "difficulty": "Easy"
    },

    "linked list": {
        "description": "A linked list is a linear data "
                       "structure where nodes contain "
                       "data and references to other nodes.",
        "time_complexity": "O(n) for search",
        "space_complexity": "O(n)",
        "difficulty": "Easy"
    },

    "stack": {
        "description": "A stack follows the LIFO "
                       "principle: Last In, First Out.",
        "time_complexity": "O(1) for push and pop",
        "space_complexity": "O(n)",
        "difficulty": "Easy"
    }
}

@tool
def get_dsa_topic(topic: str) -> dict:
    """
    Get DSA topic information including description,
    time complexity, space complexity and difficulty.

    Args:
        topic: Name of the DSA topic.
    """
    topic = topic.lower().strip()

    result = DSA_TOPICS.get(topic)

    if not result:
        return {
            "error": f"Topic '{topic}' not found."
        }

    return result