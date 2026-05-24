"""Provider abstraction layer."""
from abc import ABC, abstractmethod
from typing import AsyncIterator
from app.models.schemas import ChatChunk, Message, ModelConfig, ToolDef


class ILLMProvider(ABC):
    """Unified LLM provider interface.

    Each provider implementation translates between the unified Message/ToolDef
    schema and its own wire format, then yields normalized ChatChunk events.
    """

    @abstractmethod
    async def chat_stream(
        self,
        model: ModelConfig,
        messages: list[Message],
        tools: list[ToolDef],
    ) -> AsyncIterator[ChatChunk]:
        ...
