using Bookly.Api.Auth.Policies;
using Bookly.Api.DTOs.Admin;
using Bookly.Api.Services.Admin;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Bookly.Api.Controllers;

/// <summary>
/// Weekly opening hours of the current tenant (DEC-051): readable by every member (staff copy
/// them into their own hours), changed only by owners.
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
    public async Task<IResult> Replace(SaveWorkingHoursRequest request, CancellationToken cancellationToken) =>
        (await openingHours.ReplaceAsync(request, cancellationToken)).ToResult();
}
