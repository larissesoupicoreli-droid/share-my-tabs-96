import { useCallback, useEffect, useState } from "react";
import { currentMonthKey } from "@/lib/finance";
import { getMesAtivo, mesValido, setMesAtivo } from "@/lib/mesAtivo";

export function useMesAtivo() {
  const [mes, setMes] = useState(currentMonthKey);

  useEffect(() => {
    const salvo = getMesAtivo();
    if (salvo) setMes(salvo);
  }, []);

  const selecionarMes = useCallback((novoMes: string) => {
    if (!mesValido(novoMes)) return;
    setMesAtivo(novoMes);
    setMes(novoMes);
  }, []);

  return [mes, selecionarMes] as const;
}