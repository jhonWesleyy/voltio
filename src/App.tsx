import { useEffect } from 'react'
import { Nav } from './components/Nav'
import { CartDrawer } from './components/CartDrawer'
import { Scene3D } from './components/Product3D'
import { Hero } from './sections/Hero'
import { Efficiency } from './sections/Efficiency'
import { Vehicles } from './sections/Vehicles'
import { Exploded } from './sections/Exploded'
import { Configurator } from './sections/Configurator'
import { Specs } from './sections/Specs'
import { Solutions } from './sections/Solutions'
import { Economy } from './sections/Economy'
import { Fleet, FleetPlanner } from './sections/Fleet'
import { FleetMap } from './sections/FleetMap'
import { Cta } from './sections/Cta'
import { startSmoothScroll } from './lib/smoothScroll'
import { ScrollTrigger } from './lib/gsap'
import { useCart } from './store/cart'

export default function App() {
  const cartOpen = useCart((s) => s.open)

  useEffect(() => {
    const stop = startSmoothScroll()
    // recalcula os pins quando as fontes terminam de carregar
    document.fonts.ready.then(() => ScrollTrigger.refresh())
    return stop
  }, [])

  return (
    <>
      {/* com o carrinho aberto, o resto da página sai do alcance do teclado e do leitor de tela */}
      <div inert={cartOpen}>
      <a href="#conteudo" className="sr-only z-[80] rounded bg-volt px-3 py-2 text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      <Nav />
      <main id="conteudo">
        <Hero />
        <Efficiency />
        <Vehicles />
        <Fleet />
        <Exploded />
        <Configurator />
        <Specs />
        <Economy />
        <Solutions />
        <FleetMap />
        <FleetPlanner />
        <Cta />
      </main>
      </div>
      <CartDrawer />
      <Scene3D />
    </>
  )
}
