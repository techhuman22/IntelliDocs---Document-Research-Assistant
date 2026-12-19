"""Error shared by all tools."""


class ToolError(Exception):
    """A tool could not do what was asked. The message is safe to show to anyone."""
