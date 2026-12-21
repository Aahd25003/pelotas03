import {useState,useEffect} from "react";
import {Google,Apple,post} from "../google";
import {ArrowRight,ShieldCheck,Eye,EyeOff,ArrowLeft} from "lucide-react";
export function Exit({children="Sair da conta"}){
 return <button className="exit03" onClick={()=>post("logout").catch(()=>alert("Falha ao sair. Tente novamente."))}>{children}</button>
}
function Access(){
 const [config,set]=useState(null),[mode,change]=useState("login"),[message,warn]=useState(""),[busy,wait]=useState(false),[show,reveal]=useState(false),[address,keep]=useState("");
 useEffect(()=>{
   const controller=new AbortController();
   fetch('/auth/start',{cache:'no-store',signal:controller.signal}).then(async r=>{
     if(!r.ok)throw Error();
     set(await r.json());
   }).catch(()=>{if(!controller.signal.aborted)warn("Não foi possível iniciar a entrada.")});
   return ()=>controller.abort();
 },[]);
 function switchTo(next){change(next);warn("");reveal(false);keep("")}
 async function send(method,data){
   if(busy)return;
   warn("");wait(true);
   try{await post(method,data);if(method==="code"||method==="verify"){switchTo(method==="code"?"verify":"confirm");keep(data.email);wait(false)}}catch(e){warn(e.message);wait(false)}
 }
 const create=mode==="create";
 const verify=mode==="verify";
 const confirm=mode==="confirm";
 function submit(event){
   event.preventDefault();
   const data=Object.fromEntries(new FormData(event.currentTarget));
   if(create)return send("code",data);
   if(verify)return send("verify",{email:address,code:data.code});
   if(confirm){
     if(data.password.trim().length<8||!/\p{L}/u.test(data.password)||!/[0-9]/.test(data.password))return warn("Usa pelo menos 8 caracteres, incluindo letras e números.");
     if(data.password!==data.repeat)return warn("As senhas precisam ser iguais.");
     return send("enroll",{email:address,password:data.password});
   }
   send("password",data);
 }
 return <>
   {mode!=="login"&&<div className="authSteps03">{["E-mail","Código","Senha"].map((label,i)=><span key={label} aria-current={i===(create?0:verify?1:2)?"step":undefined}>{i+1} · {label}</span>)}</div>}
   <h2 aria-live="polite">{create?"Qual é teu e-mail?":verify?"Confirma teu código":confirm?"Cria tua senha":"Boas-vindas!"}</h2>
   <p>{create?"Vamos enviar um código para criar ou recuperar teu acesso.":verify?<>Enviamos 8 dígitos para <b>{address}</b>. O código vale por 10 minutos.</>:confirm?"E-mail confirmado. Escolhe uma senha exclusiva para o portal.":"Entra para acompanhar as reuniões e a tua vida no Capítulo."}</p>
   {!config&&!message&&<p role="status">Preparando acesso…</p>}
   {config?.client&&mode==="login"&&<Google config={config} onVerified={credential=>send("google",{credential})}/>}
   {config?.apple&&mode==="login"&&<Apple config={config} onError={warn}/>}
   {config?.password&&<>
     {mode==="login"&&(config.client||config.apple)&&<div className="divider03">ou com e-mail e senha</div>}
     <form className="authForm03" key={mode} onSubmit={submit}>
       {!confirm&&!verify&&<label>E-mail<input name="email" type="email" required maxLength={254} placeholder="nome@exemplo.com" autoComplete="username" autoCapitalize="none"/></label>}
       {verify&&<label>Código de confirmação<input autoFocus className="pin03" required name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} pattern="[0-9]{8}" placeholder="8 dígitos"/></label>}
       {!create&&!verify&&<><label>Senha do portal
         <span className="secret03">
           <input type={show?"text":"password"} required name="password" autoFocus={confirm} minLength={confirm?8:1} maxLength={128} autoComplete={confirm?"new-password":"current-password"} placeholder={confirm?"Mínimo de 8 caracteres":"Tua senha do portal"}/>
           <button type="button" aria-label={show?"Ocultar senha":"Mostrar senha"} onClick={()=>reveal(!show)}>{show?<EyeOff/>:<Eye/>}</button>
         </span>
       </label>
       {confirm&&<label>Confirma a senha<input required name="repeat" type={show?"text":"password"} maxLength={128} autoComplete="new-password"/></label>}
       {confirm&&<small>Mínimo de 8 caracteres com letras e números.</small>}</>}
       <button className="authGo03" disabled={busy}>{busy?"Aguarda…":create?"Enviar código":verify?"Confirmar código":confirm?"Salvar senha e entrar":"Entrar"} <ArrowRight size={17}/></button>
     </form>
   </>}
   {message&&<p className="authError03" role="alert">{message}</p>}
   {(verify||confirm)&&<button className="link03" disabled={busy} onClick={()=>switchTo("create")}>Solicitar outro código</button>}
   {mode!=="login"?<button className="link03" disabled={busy} onClick={()=>switchTo("login")}><ArrowLeft size={16}/>Voltar ao login</button>:
     config?.mail&&config.password&&<button className="link03" disabled={busy} onClick={()=>switchTo("create")}>Criar conta ou recuperar senha</button>}
   {mode==="login"&&<details><summary>Primeiro acesso?</summary>
     <p>Escolhe uma forma de entrada e envia tua ficha para aprovação. Se já tens cadastro, usa a mesma conta.</p>
     <p>DeMolays e Seniores informam ID, gestão e data de iniciação. Para Maçom, basta informar a Loja além do nome e nascimento.</p>
   </details>}
 </>
}
export function Entry({error,disabled=false}){
 return <div className="entry03 access03"><div className="login03">
   <div className="seal03"><img src="/brasao.svg" alt="Brasão do Capítulo Pelotas nº 03"/>
     <div><small>ORDEM DEMOLAY</small><h1>Capítulo Pelotas nº 03</h1></div>
   </div>
   <div className="join03">
     <small><ShieldCheck size={17}/> Portal dos membros</small>
     {disabled?<><h2>Acesso indisponível</h2><p>{error||"Fala com a administração para conferir teu cadastro."}</p><Exit>Trocar de conta</Exit></>:
       !error?<p role="status">Verificando teu acesso…</p>:<>
         <Access/>
         {error!=="Entre com sua conta para acessar o portal."&&<p role="alert">{error}</p>}
       </>}
   </div>
 </div></div>
}
