"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { BeautifulDateTimePicker } from "./BeautifulDateTimePicker"
import { Plus, Trash2 } from "lucide-react"
import { DictationButton } from "./DictationButton"

interface CheckOutFormProps {
  onSubmit: (data: any) => void
  esActividad?: boolean
  catalogoRegalos?: any[]
}

const ETIQUETAS_PROXIMO_PASO: Record<string, string> = {
  none: "Ninguno por ahora",
  enviar_proforma: "Enviar proforma",
  llamada_seguimiento: "Llamada de seguimiento",
  reunion_virtual: "Agendar reunión virtual",
  otro: "Otro (especificar)",
}

export function CheckOutForm({ onSubmit, esActividad = false }: CheckOutFormProps) {
  const [motivo, setMotivo] = useState("")
  const [motivoDetalle, setMotivoDetalle] = useState("")
  const [observaciones, setObservaciones] = useState("")
  const [proximoPaso, setProximoPaso] = useState("none")
  const [proximoPasoOtro, setProximoPasoOtro] = useState("")
  const [proximoPasoFecha, setProximoPasoFecha] = useState("")
  
  // Entregas state
  const [entregas, setEntregas] = useState<{tipo: string, descripcion: string, cantidad: number, costo: string}[]>([])

  // Validate date if proximoPaso requires it (i.e. not "none")
  const isDateValid = proximoPaso === "none" || proximoPasoFecha !== ""
  
  const isValidActividad = observaciones.trim().length > 5
  const isValidVisita = motivo !== "" && motivoDetalle.trim() !== "" && isDateValid && (proximoPaso !== 'otro' || proximoPasoOtro.trim() !== '')

  const isValid = esActividad ? isValidActividad : isValidVisita

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return

    let finalProximoPaso = proximoPaso
    if (proximoPaso === 'otro') finalProximoPaso = proximoPasoOtro
    if (proximoPaso === 'none') finalProximoPaso = ''
    
    let formattedDate = null;
    if (!esActividad && proximoPaso !== 'none' && proximoPasoFecha) {
       const localD = new Date(proximoPasoFecha);
       const y = localD.getFullYear();
       const m = String(localD.getMonth() + 1).padStart(2, '0');
       const d = String(localD.getDate()).padStart(2, '0');
       formattedDate = `${y}-${m}-${d}`;
    }

    onSubmit({
      temas: esActividad ? ['Actividad Interna'] : [motivo],
      otroTema: esActividad ? '' : motivoDetalle,
      observaciones,
      proximoPaso: esActividad || proximoPaso === 'none' ? null : finalProximoPaso,
      proximoPasoFecha: formattedDate,
      entregas: esActividad ? [] : entregas
    })
  }

  const addEntrega = () => {
    setEntregas([...entregas, { tipo: "souvenir", descripcion: "", cantidad: 1, costo: "" }])
  }

  const removeEntrega = (index: number) => {
    setEntregas(entregas.filter((_, i) => i !== index))
  }

  const updateEntrega = (index: number, field: string, value: any) => {
    const newEntregas = [...entregas]
    newEntregas[index] = { ...newEntregas[index], [field]: value }
    setEntregas(newEntregas)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      {!esActividad && (
        <section className="space-y-3">
          <h3 className="font-heading text-base font-semibold">
            Motivo de la visita <span className="text-destructive">*</span>
          </h3>
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-muted" role="radiogroup" aria-label="Motivo de la visita">
            {["Promo Destino", "Promo + Cotización", "Otro"].map(op => (
              <button
                key={op}
                type="button"
                role="radio"
                aria-checked={motivo === op}
                onClick={() => setMotivo(op)}
                className={`min-h-10 px-2 py-2 rounded-lg text-[13px] font-medium leading-tight transition-colors ${motivo === op ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}
              >
                {op}
              </button>
            ))}
          </div>

          {motivo === "Promo Destino" && (
            <Input 
              placeholder="¿Qué destino promocionaste?" 
              value={motivoDetalle}
              onChange={(e) => setMotivoDetalle(e.target.value)}
              className="h-12"
              required
            />
          )}
          
          {motivo === "Promo + Cotización" && (
            <Input 
              placeholder="¿De dónde y detalles de cotización?" 
              value={motivoDetalle}
              onChange={(e) => setMotivoDetalle(e.target.value)}
              className="h-12"
              required
            />
          )}

          {motivo === "Otro" && (
            <Input 
              placeholder="Especifica el motivo..." 
              value={motivoDetalle}
              onChange={(e) => setMotivoDetalle(e.target.value)}
              className="h-12"
              required
            />
          )}
        </section>
      )}

      {!esActividad && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-semibold">
              Regalos y gastos <span className="text-[13px] font-normal text-muted-foreground">(opcional)</span>
            </h3>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={addEntrega}
              className="h-8 text-xs rounded-full gap-1"
            >
              <Plus className="w-3 h-3" /> Añadir
            </Button>
          </div>

          {entregas.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">Registra souvenirs entregados o gastos (torta, comida…).</p>
          ) : (
            <div className="space-y-4 mt-4">
              {entregas.map((entrega, index) => (
                <div key={index} className="p-3 bg-card rounded-xl border border-border sombra-suave relative">
                  <button 
                    type="button" 
                    onClick={() => removeEntrega(index)}
                    aria-label="Quitar"
                    className="absolute -top-2 -right-2 grid place-items-center size-7 bg-card border border-border text-muted-foreground rounded-full shadow-sm hover:text-destructive hover:border-destructive/40"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-2">
                      <Select 
                        value={entrega.tipo} 
                        onValueChange={(val) => updateEntrega(index, 'tipo', val)}
                      >
                        <SelectTrigger className="h-10 w-full bg-card rounded-lg">
                          <SelectValue placeholder="Tipo">{({ souvenir: "Souvenir", comida: "Comida", otro: "Otro" } as Record<string, string>)[entrega.tipo] ?? "Tipo"}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="souvenir">Souvenir</SelectItem>
                          <SelectItem value="comida">Comida</SelectItem>
                          <SelectItem value="otro">Otro</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Input 
                        placeholder={entrega.tipo === 'souvenir' ? "Ej: Llavero, agenda…" : "Ej: Torta, desayuno…"}
                        value={entrega.descripcion} 
                        onChange={(e) => updateEntrega(index, 'descripcion', e.target.value)}
                        className="h-10 rounded-lg"
                        required
                      />
                    </div>

                    <div className="flex space-x-3">
                      {entrega.tipo === 'souvenir' ? (
                        <div className="w-full">
                          <Select 
                            value={entrega.cantidad.toString()} 
                            onValueChange={(v) => updateEntrega(index, 'cantidad', parseInt(v ?? '') || 1)}
                          >
                            <SelectTrigger className="h-10 w-full rounded-lg">
                              <SelectValue placeholder="Cantidad">{`${entrega.cantidad} ${entrega.cantidad === 1 ? "unidad" : "unidades"}`}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20].map(n => (
                                <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ) : (
                        <div className="w-full">
                          <Input 
                            type="number" 
                            step="0.01"
                            min="0"
                            value={entrega.costo} 
                            onChange={(e) => updateEntrega(index, 'costo', e.target.value)}
                            className="h-10 rounded-lg"
                            inputMode="decimal"
                            placeholder="Costo total ($)"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-base font-semibold">
            {esActividad ? <>Resultados <span className="text-destructive">*</span></> : <>Notas de la visita <span className="text-[13px] font-normal text-muted-foreground">(opcional)</span></>}
          </h3>
          <DictationButton onTranscription={(text) => setObservaciones(prev => prev ? `${prev} ${text}` : text)} />
        </div>
        <textarea 
          className="w-full flex min-h-[110px] rounded-xl border border-input bg-card px-3.5 py-3 text-[15px] placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:border-primary disabled:cursor-not-allowed disabled:opacity-50"
          placeholder={esActividad ? "¿Qué hiciste o a dónde fuiste? *" : "¿Qué pasó? ¿Qué dijeron?"}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          required={esActividad}
        />
      </section>

      {!esActividad && (
        <section className="space-y-3">
          <h3 className="font-heading text-base font-semibold">
            Próximo paso <span className="text-[13px] font-normal text-muted-foreground">(opcional)</span>
          </h3>
          <Select value={proximoPaso} onValueChange={(v) => setProximoPaso(v || "none")}>
            <SelectTrigger className="h-12 w-full bg-card rounded-xl">
              {/* Se muestra la etiqueta (no el valor interno como "none") */}
              <SelectValue placeholder="Seleccionar próximo paso">
                {ETIQUETAS_PROXIMO_PASO[proximoPaso] ?? "Seleccionar próximo paso"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Ninguno por ahora</SelectItem>
              <SelectItem value="enviar_proforma">Enviar proforma</SelectItem>
              <SelectItem value="llamada_seguimiento">Llamada de seguimiento</SelectItem>
              <SelectItem value="reunion_virtual">Agendar reunión virtual</SelectItem>
              <SelectItem value="otro">Otro (Especificar)</SelectItem>
            </SelectContent>
          </Select>
          
          {proximoPaso === "otro" && (
            <Input 
              placeholder="Especifica el recordatorio..." 
              value={proximoPasoOtro}
              onChange={(e) => setProximoPasoOtro(e.target.value)}
              className="h-12 mt-3"
              required
            />
          )}

          {proximoPaso !== "none" && (
            <div className="mt-4">
              <BeautifulDateTimePicker 
                value={proximoPasoFecha}
                onChange={setProximoPasoFecha}
              />
            </div>
          )}
        </section>
      )}

      <Button 
        type="submit" 
        disabled={!isValid} 
        className="w-full h-14 text-base font-semibold rounded-xl mt-2 shadow-sm"
      >
        {esActividad ? "Cerrar actividad" : "Cerrar visita"}
      </Button>
    </form>
  )
}
