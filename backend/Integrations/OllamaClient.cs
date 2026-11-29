using System.Diagnostics;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace RunWay.Api.Integrations;

public class OllamaClient : IOllamaClient
{
    private readonly HttpClient _httpClient;
    private readonly OllamaOptions _options;

    public OllamaClient(HttpClient httpClient, IOptions<OllamaOptions> options)
    {
        _httpClient = httpClient;
        _options = options.Value;
    }

    public async Task<bool> VerificarDisponibilidadeAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            using var resp = await _httpClient.GetAsync("/api/tags", cancellationToken);
            return resp.IsSuccessStatusCode;
        }
        catch
        {
            return false;
        }
    }

    public async Task<OllamaChatResult> ChatAsync(
        IReadOnlyList<OllamaChatMessage> messages,
        object? jsonSchema = null,
        CancellationToken cancellationToken = default)
    {
        var sw = Stopwatch.StartNew();
        try
        {
            var payload = new Dictionary<string, object>
            {
                ["model"] = _options.Model,
                ["stream"] = false,
                ["think"] = false,
                ["keep_alive"] = _options.KeepAlive,
                ["messages"] = messages.Select(m => new { role = m.Role, content = m.Content }),
                ["options"] = new
                {
                    temperature = 0.15,
                    top_p = 0.9,
                    num_ctx = _options.NumCtx,
                    num_predict = _options.NumPredict,
                    num_thread = _options.NumThread
                }
            };

            if (jsonSchema != null)
            {
                payload["format"] = jsonSchema;
            }

            using var resp = await _httpClient.PostAsJsonAsync("/api/chat", payload, cancellationToken);
            sw.Stop();

            if (!resp.IsSuccessStatusCode)
            {
                var errBody = await resp.Content.ReadAsStringAsync(cancellationToken);
                return new OllamaChatResult(false, string.Empty, $"HTTP {(int)resp.StatusCode}: {errBody}", sw.ElapsedMilliseconds);
            }

            using var doc = await JsonDocument.ParseAsync(
                await resp.Content.ReadAsStreamAsync(cancellationToken),
                cancellationToken: cancellationToken);

            var content = doc.RootElement
                .GetProperty("message")
                .GetProperty("content")
                .GetString() ?? string.Empty;

            return new OllamaChatResult(true, content.Trim(), null, sw.ElapsedMilliseconds);
        }
        catch (Exception ex)
        {
            sw.Stop();
            return new OllamaChatResult(false, string.Empty, ex.Message, sw.ElapsedMilliseconds);
        }
    }
}
