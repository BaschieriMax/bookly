import { BRAND_SWATCHES } from '@/features/tenant/brandPresets'
import { tenantThemeStyle } from '@/features/tenant/tenantTheme'

/**
 * The look of the demo business (dark ground, ochre, script heading), applied with the same
 * theme the public pages use: the landing shows the customer's side as it really looks.
 */
export const demoBrandStyle = tenantThemeStyle({
  primaryColor: BRAND_SWATCHES.find((swatch) => swatch.id === 'ochre')!.value,
  ground: 'Dark',
  headingFont: 'Script',
})
