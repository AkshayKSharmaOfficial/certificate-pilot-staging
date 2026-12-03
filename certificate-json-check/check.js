document.querySelector('#run').onclick = async () => {
 const result = document.querySelector('#result');
 result.textContent = 'Checking…';
 try {
   const r = await fetch("https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec", {method:'POST', body:'AKS-20000101-QQQ234',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
   if (!r.ok || !r.headers.get('Content-Type').includes('application/json')) throw Error('Unexpected response type');
   const data = await r.json();
   if (data.status !== 404 || data.body.valid !== false || Object.keys(data.body).length !== 1) throw Error('Unexpected lookup status: '+data.status);
   result.textContent = 'PASS: anonymous cross-origin JSON lookup rejected the unknown ID.';
 } catch (e) { result.textContent = 'FAIL: '+e.message; }
};