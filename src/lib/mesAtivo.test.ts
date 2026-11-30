import { afterEach, describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { getMesAtivo, mesValido, setMesAtivo } from "./mesAtivo";

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
  else Reflect.deleteProperty(globalThis, "window");
});

describe("mês selecionado na navegação", () => {
  it("preserva dezembro de 2026 ao sair da tela e voltar", () => {
    const storage = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { sessionStorage: {
        setItem: (key: string, value: string) => storage.set(key, value),
        getItem: (key: string) => storage.get(key) ?? null,
      } },
    });
    strictEqual(getMesAtivo(), null);
    setMesAtivo("2026-12-01");
    strictEqual(getMesAtivo(), "2026-12-01");
    setMesAtivo("2027-01-01");
    strictEqual(getMesAtivo(), "2027-01-01");
  });

  it("recusa meses inválidos para não quebrar os totais", () => {
    strictEqual(mesValido("2026-13-01"), false);
    strictEqual(mesValido("2026-12-30"), false);
    strictEqual(mesValido("2026-12-01"), true);
  });

  it("não compartilha o mês entre requisições no servidor", () => {
    Reflect.deleteProperty(globalThis, "window");
    setMesAtivo("2026-12-01");
    strictEqual(getMesAtivo(), null);
  });

  it("permite continuar quando o navegador bloqueia o armazenamento", () => {
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      get: () => { throw new Error("Armazenamento bloqueado"); },
    });
    // Testa bloqueio de sessionStorage, sem bloquear a própria janela.
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { get sessionStorage() { throw new Error("Armazenamento bloqueado"); } },
    });
    setMesAtivo("2026-12-01");
    strictEqual(getMesAtivo(), null);
  });
});