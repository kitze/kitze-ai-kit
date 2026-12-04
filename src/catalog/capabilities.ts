export const Capability = {
  CodeExplanation: "code-explanation",
  CodeGeneration: "code-generation",
  FunctionCalling: "function-calling",
  ImageGeneration: "image-generation",
  ImageInput: "image-input",
  ObjectGeneration: "object-generation",
  ToolStreaming: "tool-streaming",
  ToolUsage: "tool-usage",
  VisionAnalysis: "vision-analysis",
} as const;

export type CapabilityType = (typeof Capability)[keyof typeof Capability];
