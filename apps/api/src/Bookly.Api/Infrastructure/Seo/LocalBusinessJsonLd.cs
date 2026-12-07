using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Unicode;

namespace Bookly.Api.Infrastructure.Seo;

/// <summary>One weekly opening interval in the business's local time (DEC-051).</summary>
public sealed record OpeningInterval(DayOfWeek Day, TimeOnly Opens, TimeOnly Closes);

/// <summary>
/// DEC-052: schema.org <c>LocalBusiness</c> data for the public page of a tenant, written by the
/// server as a JSON-LD block so that Google can show the business with its opening hours (local SEO).
/// </summary>
public static class LocalBusinessJsonLd
{
    /// <summary>
    /// Escapes &lt; &gt; &amp; and quotes as \uXXXX, so a business name like "&lt;/script&gt;" cannot end the
    /// script block, but keeps accented letters readable.
    /// </summary>
    private static readonly JsonSerializerOptions Options = new()
    {
        Encoder = JavaScriptEncoder.Create(UnicodeRanges.All),
    };

    /// <summary>Monday first, as people read a week in Italy (and as Google's examples list it).</summary>
    private static readonly DayOfWeek[] WeekOrder =
    [
        DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday,
        DayOfWeek.Friday, DayOfWeek.Saturday, DayOfWeek.Sunday,
    ];

    /// <summary>The whole <c>&lt;script type="application/ld+json"&gt;</c> element.</summary>
    public static string ScriptTag(
        string name,
        string url,
        string? telephone,
        string? address,
        string? imageUrl,
        IReadOnlyCollection<OpeningInterval> openingHours) =>
        $"<script type=\"application/ld+json\">{Json(name, url, telephone, address, imageUrl, openingHours)}</script>";

    public static string Json(
        string name,
        string url,
        string? telephone,
        string? address,
        string? imageUrl,
        IReadOnlyCollection<OpeningInterval> openingHours)
    {
        var data = new JsonObject
        {
            ["@context"] = "https://schema.org",
            ["@type"] = "LocalBusiness",
            ["@id"] = url,
            ["name"] = name,
            ["url"] = url,
        };
        if (!string.IsNullOrWhiteSpace(telephone))
        {
            data["telephone"] = telephone.Trim();
        }

        if (!string.IsNullOrWhiteSpace(address))
        {
            // The address is a single free-text field: it goes whole into streetAddress.
            data["address"] = new JsonObject
            {
                ["@type"] = "PostalAddress",
                ["streetAddress"] = address.Trim(),
            };
        }

        if (imageUrl is not null)
        {
            data["image"] = imageUrl;
        }

        var specification = Specification(openingHours);
        if (specification.Count > 0)
        {
            data["openingHoursSpecification"] = specification;
        }

        return data.ToJsonString(Options);
    }

    /// <summary>
    /// One entry per distinct interval, with every day that has it: "Lun–Sab 09:00–13:00 and 14:30–19:00"
    /// becomes two entries of six days each. A day without intervals is closed (it is simply not listed).
    /// </summary>
    private static JsonArray Specification(IReadOnlyCollection<OpeningInterval> openingHours)
    {
        var entries = openingHours
            .Where(i => i.Closes > i.Opens)
            .Distinct()
            .GroupBy(i => (i.Opens, i.Closes))
            .OrderBy(g => g.Min(i => Array.IndexOf(WeekOrder, i.Day)))
            .ThenBy(g => g.Key.Opens)
            .ThenBy(g => g.Key.Closes)
            .Select(g => (JsonNode)new JsonObject
            {
                ["@type"] = "OpeningHoursSpecification",
                ["dayOfWeek"] = new JsonArray(g
                    .Select(i => i.Day)
                    .OrderBy(d => Array.IndexOf(WeekOrder, d))
                    .Select(d => (JsonNode)JsonValue.Create(d.ToString())!)
                    .ToArray()),
                ["opens"] = g.Key.Opens.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture),
                ["closes"] = g.Key.Closes.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture),
            })
            .ToArray();
        return new JsonArray(entries);
    }
}
