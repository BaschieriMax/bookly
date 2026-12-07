using System.Text.Json;
using Bookly.Api.Infrastructure.Seo;

namespace Bookly.Api.UnitTests;

/// <summary>DEC-052: schema.org LocalBusiness data with the opening hours for Google.</summary>
public sealed class LocalBusinessJsonLdTests
{
    private static OpeningInterval At(DayOfWeek day, string opens, string closes) =>
        new(day, TimeOnly.Parse(opens, System.Globalization.CultureInfo.InvariantCulture), TimeOnly.Parse(closes, System.Globalization.CultureInfo.InvariantCulture));

    [Fact]
    public void Same_intervals_on_several_days_become_one_entry_each_week_starting_on_monday()
    {
        var hours = new List<OpeningInterval>();
        foreach (var day in new[] { DayOfWeek.Saturday, DayOfWeek.Monday, DayOfWeek.Tuesday, DayOfWeek.Wednesday, DayOfWeek.Thursday, DayOfWeek.Friday })
        {
            hours.Add(At(day, "14:30", "19:00"));
            hours.Add(At(day, "09:00", "13:00"));
        }

        hours.Add(At(DayOfWeek.Sunday, "10:00", "12:30"));

        var json = LocalBusinessJsonLd.Json("Barberia", "https://app.test/b/barberia", "+39 333 1234567", "Via Emilia 1, Modena", null, hours);

        using var doc = JsonDocument.Parse(json);
        var spec = doc.RootElement.GetProperty("openingHoursSpecification").EnumerateArray().ToList();
        Assert.Equal(3, spec.Count);
        string[] weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        Assert.Equal(weekdays, spec[0].GetProperty("dayOfWeek").EnumerateArray().Select(d => d.GetString()));
        Assert.Equal("09:00", spec[0].GetProperty("opens").GetString());
        Assert.Equal("13:00", spec[0].GetProperty("closes").GetString());
        Assert.Equal("14:30", spec[1].GetProperty("opens").GetString());
        Assert.Equal("19:00", spec[1].GetProperty("closes").GetString());
        Assert.Equal(["Sunday"], spec[2].GetProperty("dayOfWeek").EnumerateArray().Select(d => d.GetString()));
        Assert.Equal("OpeningHoursSpecification", spec[2].GetProperty("@type").GetString());

        var root = doc.RootElement;
        Assert.Equal("https://schema.org", root.GetProperty("@context").GetString());
        Assert.Equal("LocalBusiness", root.GetProperty("@type").GetString());
        Assert.Equal("https://app.test/b/barberia", root.GetProperty("url").GetString());
        Assert.Equal("+39 333 1234567", root.GetProperty("telephone").GetString());
        Assert.Equal("Via Emilia 1, Modena", root.GetProperty("address").GetProperty("streetAddress").GetString());
        Assert.False(root.TryGetProperty("image", out _));
    }

    [Fact]
    public void Without_opening_hours_phone_or_address_those_properties_are_left_out()
    {
        var json = LocalBusinessJsonLd.Json("Barberia", "https://app.test/b/barberia", " ", null, "https://app.test/logo", []);

        using var doc = JsonDocument.Parse(json);
        Assert.False(doc.RootElement.TryGetProperty("openingHoursSpecification", out _));
        Assert.False(doc.RootElement.TryGetProperty("telephone", out _));
        Assert.False(doc.RootElement.TryGetProperty("address", out _));
        Assert.Equal("https://app.test/logo", doc.RootElement.GetProperty("image").GetString());
    }

    [Fact]
    public void The_script_block_cannot_be_closed_by_the_business_name_and_keeps_accents_readable()
    {
        var tag = LocalBusinessJsonLd.ScriptTag("Bellezza & Più </script><script>alert(1)", "https://app.test/b/x", null, null, null, []);

        Assert.StartsWith("<script type=\"application/ld+json\">", tag, StringComparison.Ordinal);
        Assert.Equal(1, CountOf(tag, "</script>"));
        Assert.Contains("Più", tag, StringComparison.Ordinal);
        Assert.Contains("\\u003C/script\\u003E", tag, StringComparison.Ordinal);
    }

    private static int CountOf(string text, string value)
    {
        var count = 0;
        for (var i = text.IndexOf(value, StringComparison.Ordinal); i >= 0; i = text.IndexOf(value, i + 1, StringComparison.Ordinal))
        {
            count++;
        }

        return count;
    }
}
