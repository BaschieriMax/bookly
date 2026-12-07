using Bookly.Api.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Bookly.Api.Data.Configurations;

internal sealed class TenantClosureConfiguration : IEntityTypeConfiguration<TenantClosure>
{
    public void Configure(EntityTypeBuilder<TenantClosure> builder)
    {
        builder.Property(c => c.Kind).HasConversion<string>().HasMaxLength(20);
        builder.Property(c => c.Label).HasMaxLength(60);
        builder.HasIndex(c => new { c.TenantId, c.EndDate });

        builder.HasOne<Tenant>().WithMany().HasForeignKey(c => c.TenantId).OnDelete(DeleteBehavior.Restrict);

        builder.ToTable(t => t.HasCheckConstraint("CK_TenantClosures_Range", "\"EndDate\" >= \"StartDate\""));
    }
}
