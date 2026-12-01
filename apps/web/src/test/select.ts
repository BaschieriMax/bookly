import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Opens a Select or Combobox (DEC-046) and picks the option with the given name. */
export async function chooseOption(trigger: HTMLElement, option: string | RegExp) {
  await userEvent.click(trigger)
  await userEvent.click(await screen.findByRole('option', { name: option }))
}
