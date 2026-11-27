"use client"

import { useState, useEffect } from "react"

interface VisitaTimerProps {
  horaInicio: string
}

export function VisitaTimer({ horaInicio }: VisitaTimerProps) {
  const [segundosTranscurridos, setSegundosTranscurridos] = useState(0)

  useEffect(() => {
    const inicio = new Date(horaInicio).getTime()
    
    const updateTimer = () => {
      const ahora = Date.now()
      setSegundosTranscurridos(Math.floor((ahora - inicio) / 1000))
    }

    updateTimer()
    const intervalId = setInterval(updateTimer, 1000)
    
    return () => clearInterval(intervalId)
  }, [horaInicio])

  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600)
    const mins = Math.floor((totalSeconds % 3600) / 60)
    const secs = totalSeconds % 60
    
    return [
      hrs.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0')
    ].join(':')
  }

  return (
    <p className="font-mono text-[40px] leading-none font-medium tabular tracking-tight" aria-live="off">
      {formatTime(segundosTranscurridos)}
    </p>
  )
}
