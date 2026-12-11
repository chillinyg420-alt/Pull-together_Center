(() => {
  const C = window.APP_CONFIG || {};
  const $ = id => document.getElementById(id);
  let idToken = null, profile = null, tasks = [], forms = [], users = [], activeForm = null;
  const apiUrl = C.GAS_WEB_APP_URL;
  const toast = msg => { const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); };
  const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function jsonp(action, extra={}) {
    return new Promise((resolve,reject)=>{
      if(!apiUrl || apiUrl.includes("YOUR_DEPLOYMENT")) return reject(Error("config.js에 Apps Script 배포 URL을 입력하세요."));
      const cb="gas_cb_"+Math.random().toString(36).slice(2);
      const script=document.createElement("script");
      const timer=setTimeout(()=>{cleanup();reject(Error("서버 응답 시간 초과"));},20000);
      function cleanup(){clearTimeout(timer);delete window[cb];script.remove();}
      window[cb]=data=>{cleanup(); data.ok?resolve(data):reject(Error(data.error||"요청 실패"));};
      const params=new URLSearchParams({action,token:idToken,callback:cb,...extra});
      script.src=apiUrl+"?"+params.toString();script.onerror=()=>{cleanup();reject(Error("서버 연결 실패"));};
      document.body.appendChild(script);
    });
  }
  async function post(action,payload) {
    const requestId=crypto.randomUUID();
    const form=$("gasPostForm");form.innerHTML="";
    const fields={action,token:idToken,requestId,payload:JSON.stringify(payload)};
    Object.entries(fields).forEach(([k,v])=>{const i=document.createElement("input");i.type="hidden";i.name=k;i.value=v;form.appendChild(i);});
    form.action=apiUrl;form.submit();
    for(let i=0;i<30;i++){
      await new Promise(r=>setTimeout(r,900));
      try { const result=await jsonp("getOperation",{requestId}); if(result.result){if(!result.result.ok)throw Error(result.result.error||"처리 실패");return result.result.data;} } catch(e){ if(i===29)throw e; }
    }
    throw Error("처리 결과 확인 시간이 초과되었습니다. 새로고침 후 상태를 확인하세요.");
  }
  function showLogin(message=""){ $("loginPanel").classList.remove("hidden");$("appPanel").classList.add("hidden");$("userBox").classList.add("hidden");$("loginMessage").textContent=message; }
  function showApp(){ $("loginPanel").classList.add("hidden");$("appPanel").classList.remove("hidden");$("userBox").classList.remove("hidden");$("userEmail").textContent=profile.email;$("roleLabel").textContent=profile.store||"전체 관리";$("rolePill").textContent=profile.role==="admin"?"관리자":"매장 사용자";document.querySelectorAll(".admin-only").forEach(x=>x.classList.toggle("hidden",profile.role!=="admin")); }
  window.handleCredential = async response => {
    idToken=response.credential;
    try { const r=await jsonp("me");profile=r.profile;showApp();await refresh(); }
    catch(e){idToken=null;showLogin(e.message);}
  };
  function initGoogle(){ if(!window.google?.accounts?.id){setTimeout(initGoogle,300);return;} if(!C.GOOGLE_CLIENT_ID||C.GOOGLE_CLIENT_ID.startsWith("YOUR_")){$("loginMessage").textContent="config.js에 Google OAuth Client ID를 입력하세요.";return;}google.accounts.id.initialize({client_id:C.GOOGLE_CLIENT_ID,callback:handleCredential});google.accounts.id.renderButton($("googleButton"),{theme:"outline",size:"large",shape:"pill",text:"signin_with",width:260}); }
  async function refresh(){ const [t,f]=await Promise.all([jsonp("listTasks"),jsonp("listForms")]);tasks=t.tasks||[];forms=f.forms||[];renderTasks();renderForms(); }
  function renderTasks(){ const box=$("taskList");if(!tasks.length){box.innerHTML='<div class="empty">아직 등록된 업무가 없습니다.</div>';return;}box.innerHTML=tasks.map(t=>`<article class="task-card"><h4>${esc(t.title)}</h4><p class="muted">${esc(t.description||"")}</p><div class="meta">마감: ${esc(t.due||"미지정")} · 대상: ${esc(t.storeCount||"전체")}개 매장</div><span class="status ${t.myStatus==="제출 완료"?"done":""}">${esc(t.myStatus||"미작성")}</span><div class="actions"><button class="btn primary" data-task="${esc(t.id)}">열기 / 제출</button>${profile.role==="admin"?`<button class="btn ghost" data-export="${esc(t.id)}">엑셀 다운로드</button>`:""}</div></article>`).join("");box.querySelectorAll("[data-task]").forEach(b=>b.onclick=()=>openTask(b.dataset.task));box.querySelectorAll("[data-export]").forEach(b=>b.onclick=()=>exportTask(b.dataset.export)); }
  function renderForms(){const box=$("formList");if(!forms.length){box.innerHTML='<div class="empty">등록된 온라인 양식이 없습니다.</div>';return;}box.innerHTML=forms.map(f=>`<article class="task-card"><h4>${esc(f.title)}</h4><p class="muted">${esc(f.description||"")}</p><div class="meta">질문 ${f.questions.length}개</div><button class="btn primary" data-form="${esc(f.id)}">응답하기</button>${profile.role==="admin"?` <button class="btn ghost" data-form-export="${esc(f.id)}">응답 다운로드</button>`:""}</article>`).join("");box.querySelectorAll("[data-form]").forEach(b=>b.onclick=()=>openForm(b.dataset.form));box.querySelectorAll("[data-form-export]").forEach(b=>b.onclick=()=>exportForm(b.dataset.form));}
  async function openTask(id){const t=tasks.find(x=>x.id===id);if(!t)return;activeForm={type:"task",id,item:t};$("answerTitle").textContent=t.title;$("answerFields").innerHTML=t.fields.map((f,i)=>`<label>${esc(f)}<textarea data-answer="${i}" rows="2"></textarea></label>`).join("");$("answerDialog").showModal();}
  async function openForm(id){const f=forms.find(x=>x.id===id);if(!f)return;activeForm={type:"form",id,item:f};$("answerTitle").textContent=f.title;$("answerFields").innerHTML=f.questions.map((q,i)=>`<label>${esc(q)}<textarea data-answer="${i}" rows="2"></textarea></label>`).join("");$("answerDialog").showModal();}
  async function exportTask(id){try{const r=await jsonp("taskResults",{taskId:id});downloadXlsx(r.rows||[], "업무_"+id+".xlsx");}catch(e){toast(e.message);}}
  async function exportForm(id){try{const r=await jsonp("formResults",{formId:id});downloadXlsx(r.rows||[], "양식_"+id+".xlsx");}catch(e){toast(e.message);}}
  function downloadXlsx(rows,name){if(!rows.length){toast("다운로드할 데이터가 없습니다.");return;}const ws=XLSX.utils.json_to_sheet(rows);const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"취합결과");XLSX.writeFile(wb,name);}
  document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===b));["tasks","forms","admin"].forEach(t=>$(t+"Tab").classList.toggle("hidden",t!==b.dataset.tab));if(b.dataset.tab==="admin")loadUsers();});
  $("logoutBtn").onclick=()=>{idToken=null;profile=null;google.accounts.id.disableAutoSelect();showLogin();};
  $("newTaskBtn").onclick=()=>$("taskDialog").showModal();$("newFormBtn").onclick=()=>$("formDialog").showModal();
  $("saveTaskBtn").onclick=async e=>{e.preventDefault();try{await post("createTask",{title:$("taskTitle").value,description:$("taskDesc").value,due:$("taskDue").value,stores:$("taskStores").value.split(",").map(x=>x.trim()).filter(Boolean),fields:$("taskFields").value.split("\n").map(x=>x.trim()).filter(Boolean)});$("taskDialog").close();$("taskForm").reset();await refresh();toast("업무를 등록했습니다.");}catch(x){toast(x.message);}};
  $("saveFormBtn").onclick=async e=>{e.preventDefault();try{await post("createForm",{title:$("formTitle").value,description:$("formDesc").value,questions:$("formQuestions").value.split("\n").map(x=>x.trim()).filter(Boolean)});$("formDialog").close();$("formCreateForm").reset();await refresh();toast("양식을 등록했습니다.");}catch(x){toast(x.message);}};
  $("submitAnswerBtn").onclick=async e=>{e.preventDefault();if(!activeForm)return;const values=[...$("answerFields").querySelectorAll("[data-answer]")].map(x=>x.value);try{await post("submitResponse",{type:activeForm.type,id:activeForm.id,values});$("answerDialog").close();await refresh();toast("제출했습니다.");}catch(x){toast(x.message);}};
  async function loadUsers(){try{const r=await jsonp("listUsers");users=r.users||[];$("userList").innerHTML=users.map(u=>`<div class="user-row"><div><strong>${esc(u.email)}</strong><small>${esc(u.store||"")} · ${u.role==="admin"?"관리자":"일반 사용자"} · ${u.active?"활성":"비활성"}</small></div>${u.email!==profile.email&&u.active?`<button class="btn ghost" data-disable="${esc(u.email)}">비활성화</button>`:""}</div>`).join("");$("userList").querySelectorAll("[data-disable]").forEach(b=>b.onclick=async()=>{if(!confirm(b.dataset.disable+" 계정을 비활성화할까요?"))return;try{await post("disableUser",{email:b.dataset.disable});await loadUsers();toast("계정을 비활성화했습니다.");}catch(e){toast(e.message);}});}catch(e){toast(e.message);}}
  $("addUserBtn").onclick=async()=>{try{await post("addUser",{email:$("newEmail").value.trim(),store:$("newStore").value.trim(),role:$("newRole").value});$("newEmail").value="";$("newStore").value="";await loadUsers();toast("계정을 등록했습니다.");}catch(e){toast(e.message);}};
  $("uploadExcelBtn").onclick=async e=>{e.preventDefault();const file=$("excelFile").files[0];if(!file){toast("엑셀 파일을 선택하세요.");return;}try{const data=await file.arrayBuffer();const wb=XLSX.read(data);const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{defval:""});if(!rows.length)throw Error("엑셀 데이터가 비어 있습니다.");const result=await post("importExcel",{filename:file.name,rows});toast(`${result.count}개 행을 가져왔습니다.`);$("uploadDialog").close();await refresh();}catch(x){toast(x.message);}};
  // 엑셀 가져오기 기능은 업무 생성 버튼 옆 메뉴로 연결
  const importBtn=document.createElement("button");importBtn.className="btn ghost admin-only";importBtn.textContent="엑셀 가져오기";importBtn.onclick=()=>$("uploadDialog").showModal();$("newTaskBtn").after(importBtn);
  initGoogle();
})();
