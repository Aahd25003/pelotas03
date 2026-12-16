import {Google,post} from "../google";
import { ArrowRight, ShieldCheck } from "lucide-react";
export function Exit({ children = "Sair da conta" }) {
  return (
    <button className="exit03" onClick={()=>post("logout").catch(()=>alert("Falha ao sair. Tente novamente."))}>{children}</button>
  );
}
export function Entry({ error, disabled = false }) {
  return (
    <div className="entry03">
      <div className="login03">
        <div className="seal03">
          <img src="/brasao.svg" alt="Brasão do Capítulo Pelotas nº 03" />
          <small>ORDEM DEMOLAY</small>
          <h1>Capítulo Pelotas nº 03</h1>
        </div>
        <div className="join03">
          <small>
            <ShieldCheck size={17} /> Portal dos membros
          </small>
          {disabled ? (
            <>
              <h2>Acesso desativado</h2>
              <p>Fala com a administração para conferir teu cadastro.</p>
              <Exit>Trocar de conta</Exit>
            </>
          ) : !error ? (
            <p role="status">Verificando teu acesso…</p>
          ) : (
            <>
              <h2>Boas-vindas!</h2>
              <p>
                Acessa a agenda, acompanha tua frequência e consulta os
                documentos do Capítulo.
              </p>
              <Google/>
              {error !== "Entre com sua conta para acessar o portal." && (
                <p role="alert">
                  {error}{" "}
                  <button onClick={() => location.reload()}>
                    Tentar novamente
                  </button>
                </p>
              )}
              <details>
                <summary>Primeiro acesso?</summary>
                <p>
                  A administração recebe teus dados quando tu envias a ficha.
                  Completa a ficha com nome, ID DeMolay, gestão de iniciação,
                  grau e dia e mês do aniversário. A foto e a data de iniciação
                  são opcionais.
                </p>
                <p>
                  O acesso aos dados internos depende da aprovação da
                  administração.
                </p>
              </details>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
