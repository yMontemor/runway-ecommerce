namespace RunWay.Api.Integrations;

public class OllamaOptions
{
    public const string SectionName = "Ollama";

    public string BaseUrl { get; set; } = "http://localhost:11434";
    public string Model { get; set; } = "runway-qwen3";
    public int TimeoutSeconds { get; set; } = 120;
    public int NumCtx { get; set; } = 4096;
    public int NumPredict { get; set; } = 224;
    public int NumThread { get; set; } = 6;
    public string KeepAlive { get; set; } = "30m";
}
