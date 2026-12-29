import { LogoAnimado } from 'frontend'

// La vista previa muestra el isotipo ya armado; en la app la animación se reproduce una vez.
export const Isotipo = () => (
  <div className="flex items-end gap-8 p-4">
    <style>{'.logo-animado .logo-barra, .logo-animado .logo-estrella { animation: none }'}</style>
    <LogoAnimado className="w-32" />
    <LogoAnimado className="w-16" />
    <LogoAnimado className="w-8" />
  </div>
)
