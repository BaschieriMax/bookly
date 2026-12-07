using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Bookly.Api.IntegrationTests.Infrastructure;

namespace Bookly.Api.IntegrationTests;

/// <summary>The deliberate error used to check Sentry in production (DEC-031, docs/deploy.md §9).</summary>
[Collection(DatabaseCollection.Name)]
public sealed class MonitoringTests(PostgresFixture database) : IDisposable
{
    private readonly BooklyApiFactory _factory = new(database);

    private static async Task<HttpResponseMessage> RunAsync(HttpClient client, string? secret = BooklyApiFactory.JobSecret)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/jobs/monitoring-test");
        if (secret is not null)
        {
            request.Headers.Add("X-Job-Secret", secret);
        }

        return await client.SendAsync(request);
    }

    [Fact]
    public async Task The_test_error_requires_the_job_secret()
    {
        using var client = _factory.CreateClient();

        using var missing = await RunAsync(client, secret: null);
        using var wrong = await RunAsync(client, secret: "not-the-secret");

        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, wrong.StatusCode);
    }

    [Fact]
    public async Task Without_a_dsn_it_says_that_sentry_is_off()
    {
        using var client = _factory.CreateClient();

        using var response = await RunAsync(client);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("jobs.monitoring_disabled", problem.GetProperty("code").GetString());
    }

    public void Dispose() => _factory.Dispose();
}
