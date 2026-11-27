/** Marco de celular para las vistas previas de diseño (solo desarrollo). */
export function MarcoCelular({ children, titulo, conNav }: { children: React.ReactNode, titulo?: string, conNav?: React.ReactNode }) {
  return (
    <figure className="flex flex-col items-center gap-3">
      <div className="w-[390px] h-[844px] rounded-[2.5rem] border-[10px] border-ink/90 bg-background overflow-hidden relative shadow-2xl">
        <div className="h-full overflow-y-auto px-4 pt-5 pb-28">{children}</div>
        {conNav && <div className="absolute inset-x-0 bottom-0 [&_nav]:!absolute [&_nav]:!flex">{conNav}</div>}
      </div>
      {titulo && <figcaption className="text-sm font-medium text-muted-foreground">{titulo}</figcaption>}
    </figure>
  )
}
