import { useMutation } from '@tanstack/react-query'
import axios from 'axios'
import { web3formsKey } from './homeConfig'

/** What a business sends from "Richiedi una demo" (DEC-049). */
export interface DemoRequest {
  name: string
  business: string
  kind: string
  phone: string
  email: string
  message: string
  /** Honeypot: a field people never see; Web3Forms drops submissions that fill it. */
  botcheck: boolean
}

const WEB3FORMS_URL = 'https://api.web3forms.com/submit'

interface Web3FormsResponse {
  success: boolean
  message?: string
}

/**
 * Sends the request to Web3Forms, which emails it to Turnora's inbox. A plain axios call, not
 * the API client: another origin, no cookies and no XSRF header. The site's CSP allows this
 * origin in connect-src.
 */
export async function sendDemoRequest(request: DemoRequest, subject: string): Promise<void> {
  const key = web3formsKey()
  if (!key) throw new Error('Web3Forms key missing')
  const { data } = await axios.post<Web3FormsResponse>(
    WEB3FORMS_URL,
    {
      access_key: key,
      subject,
      from_name: 'Turnora',
      // Web3Forms uses "email" as reply-to: answering the email writes to the business.
      name: request.name,
      email: request.email,
      'Nome dell’attività': request.business,
      'Tipo di attività': request.kind,
      Telefono: request.phone,
      Messaggio: request.message || '—',
      botcheck: request.botcheck,
    },
    { headers: { Accept: 'application/json' }, withCredentials: false, timeout: 15_000 },
  )
  if (!data.success) throw new Error(data.message ?? 'Web3Forms refused the request')
}

export function useSendDemoRequest() {
  return useMutation({
    mutationFn: ({ request, subject }: { request: DemoRequest; subject: string }) =>
      sendDemoRequest(request, subject),
  })
}
