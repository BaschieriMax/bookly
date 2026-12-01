using System.Text.Encodings.Web;
using Microsoft.Extensions.Options;

namespace Bookly.Api.Infrastructure.Seo;

/// <summary>
/// DEC-049: the landing page ("/") is served with its own title, description and Open Graph tags,
/// so the link Turnora shares with businesses (WhatsApp, email) shows a preview and search engines
/// index what Turnora does. The texts match the landing (apps/web/src/i18n/it/home.json, meta).
/// </summary>
public static class HomePageMeta
{
    public const string Title = "Turnora · Prenotazioni online per barbieri, parrucchieri ed estetiste";

    public const string Description =
        "Una pagina di prenotazione con il tuo logo e i tuoi colori: i clienti scelgono servizio, operatore e orario, " +
        "tu gestisci tutto dal calendario. Dal telefono o dal computer.";

    private static readonly HtmlEncoder Encoder = HtmlEncoder.Create(System.Text.Unicode.UnicodeRanges.All);

    public static IEndpointRouteBuilder MapHomePageMeta(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/", ServeAsync).ExcludeFromDescription();
        return endpoints;
    }

    private static async Task<IResult> ServeAsync(
        HttpContext context,
        IIndexHtmlProvider indexHtml,
        IOptions<AppOptions> appOptions,
        CancellationToken cancellationToken)
    {
        var html = await indexHtml.GetAsync(cancellationToken);
        if (html is null)
        {
            return Results.NotFound(); // no built SPA (development with Vite, tests)
        }

        var baseUrl = appOptions.Value.PublicBaseUrl.TrimEnd('/');
        var title = Encoder.Encode(Title);
        var description = Encoder.Encode(Description);
        var tags = new[]
        {
            $"<title>{title}</title>",
            $"<link rel=\"canonical\" href=\"{Encoder.Encode(baseUrl + "/")}\" />",
            "<meta property=\"og:type\" content=\"website\" />",
            "<meta property=\"og:locale\" content=\"it_IT\" />",
            "<meta property=\"og:site_name\" content=\"Turnora\" />",
            $"<meta property=\"og:title\" content=\"{title}\" />",
            $"<meta property=\"og:description\" content=\"{description}\" />",
            $"<meta property=\"og:url\" content=\"{Encoder.Encode(baseUrl + "/")}\" />",
            $"<meta property=\"og:image\" content=\"{Encoder.Encode(baseUrl + "/icon-512.png")}\" />",
            "<meta name=\"twitter:card\" content=\"summary\" />",
        };

        context.Response.Headers.CacheControl = "no-cache";
        var page = html.Replace(ShellTags.Title, string.Join("\n    ", tags), StringComparison.Ordinal);
        return Results.Content(page, "text/html; charset=utf-8");
    }
}
