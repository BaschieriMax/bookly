using Bookly.Api.Entities;
using Bookly.Api.Services.Availability;

namespace Bookly.Api.UnitTests;

/// <summary>DEC-054: joining closures for "Chiuso per ferie fino al …".</summary>
public sealed class ClosuresTests
{
    private static ClosedDays Days(string start, string end, ClosureKind kind = ClosureKind.Vacation, string? label = null) =>
        new(DateOnly.Parse(start), DateOnly.Parse(end), kind, label);

    [Fact]
    public void Adjacent_closures_are_joined_and_keep_the_first_kind_and_label()
    {
        var merged = Closures.Merge([
            Days("2027-12-27", "2027-12-31", ClosureKind.Vacation),
            Days("2027-12-24", "2027-12-26", ClosureKind.Holiday, "Natale"),
            Days("2028-01-01", "2028-01-01", ClosureKind.Holiday),
            Days("2028-01-06", "2028-01-06", ClosureKind.Holiday, "Epifania"),
        ]);

        Assert.Equal(
            [Days("2027-12-24", "2028-01-01", ClosureKind.Holiday, "Natale"), Days("2028-01-06", "2028-01-06", ClosureKind.Holiday, "Epifania")],
            merged);
    }

    [Fact]
    public void A_contained_closure_does_not_shorten_the_run()
    {
        var merged = Closures.Merge([Days("2027-08-01", "2027-08-31"), Days("2027-08-10", "2027-08-15")]);

        Assert.Equal([Days("2027-08-01", "2027-08-31")], merged);
        Assert.True(merged.IsClosed(DateOnly.Parse("2027-08-31")));
        Assert.False(merged.IsClosed(DateOnly.Parse("2027-09-01")));
    }
}
