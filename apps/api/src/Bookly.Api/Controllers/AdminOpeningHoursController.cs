using Bookly.Api.Auth.Policies;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Services.Admin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Bookly.Api.Controllers;

/// <summary>
/// Weekly opening hours of the current tenant (DEC-051): readable by every member (staff copy
/// them into their own hours), changed only by owners, who can also apply them to the staff
/// members they tick (DEC-053).
/// </summary>
[ApiController]
[Route("api/admin/opening-hours")]
[Authorize(Policy = Policies.TenantMember)]
[Produces("application/json")]
public sealed class AdminOpeningHoursController(OpeningHoursService openingHours) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<WorkingIntervalDto>> Get(CancellationToken cancellationToken) => openingHours.GetAsync(cancellationToken);

    [HttpPut]
    [Authorize(Policy = Policies.TenantOwner)]
    [ProducesResponseType<IReadOnlyList<WorkingIntervalDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IResult> Replace(SaveOpeningHoursRequest request, CancellationToken cancellationToken) =>
        (await openingHours.ReplaceAsync(request, cancellationToken)).ToResult();
}
