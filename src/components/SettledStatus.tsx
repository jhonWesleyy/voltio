import { useEffect, useRef, useState } from 'react'

/**
 * Aviso para leitor de tela que espera o valor parar de mudar. Mover um slider
 * gera um único anúncio com o resultado, em vez de um por passo.
 */
export function SettledStatus({ text, delay = 900 }: { text: string; delay?: number }) {
  const [said, setSaid] = useState('')
  const initial = useRef(text)
  useEffect(() => {
    if (text === initial.current) return
    initial.current = ''
    const id = window.setTimeout(() => setSaid(text), delay)
    return () => window.clearTimeout(id)
  }, [text, delay])
  return <p className="sr-only" role="status">{said}</p>
}
