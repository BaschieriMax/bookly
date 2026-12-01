import { createContext, useContext } from 'react'

/**
 * Where pop-ups (dropdowns, date pickers) are mounted. The public pages of a business set it
 * to an element inside their themed root, so a pop-up keeps the business's colours and fonts
 * (they are CSS variables on that root, DEC-016); elsewhere pop-ups go to document.body.
 */
export const PortalContainerContext = createContext<HTMLElement | null>(null)

export const usePortalContainer = () => useContext(PortalContainerContext) ?? undefined
