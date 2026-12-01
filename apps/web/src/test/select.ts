import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Opens a Select or Combobox (DEC-046) and picks the option whose name starts with `option`
 * (an option's name also holds its detail line, "Luca Primo orario libero 15:00").
 */
export async function chooseOption(trigger: HTMLElement, option: string | RegExp) {
  await userEvent.click(trigger)
  const name = typeof option === 'string' ? new RegExp(`^${escape(option)}(\\s|$)`) : option
  await userEvent.click(await screen.findByRole('option', { name }))
}
