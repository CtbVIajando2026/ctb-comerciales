import { obtenerAgenciasDirectorio } from "@/app/(comerciales)/actions_agencias"
import { DirectorioClient } from "@/components/comerciales/DirectorioClient"
import { Building2 } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { LogoCTB } from "@/components/shared/LogoCTB"

export default async function AgenciasPage() {
  const agencias = await obtenerAgenciasDirectorio()
  
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let ciudadUsuario = "Quito"
  if (user) {
    const { data } = await supabase.from('usuarios_perfil').select('ciudad_zona').eq('id', user.id).single()
    if (data?.ciudad_zona) {
      ciudadUsuario = data.ciudad_zona
    }
  }

  return (
    <div className="bg-background min-h-screen">
      <header className="sticky top-[-1rem] md:top-[-2rem] z-10 bg-background/95 backdrop-blur border-b border-border p-4 flex items-center justify-between pt-6 -mx-4 md:-mx-8 -mt-4 md:-mt-8 mb-6">
        <div className="space-y-0.5">
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center">
            <Building2 className="w-5 h-5 mr-2 text-primary" />
            Directorio
          </h1>
          <p className="text-sm text-muted-foreground">Busca y gestiona tus agencias.</p>
        </div>
        <LogoCTB alt="CTB" className="h-16 w-auto object-contain drop-shadow-sm ml-4" tamano={64} />
      </header>

      <main className="p-4 pb-32">
        <DirectorioClient agenciasIniciales={agencias} ciudadComercial={ciudadUsuario} />
      </main>
    </div>
  )
}
