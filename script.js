const archiveItems = window.archiveWorks || [];
const shopItems = archiveItems.filter((item) => item.shopEligible);
const ownerEmails = {
  DY: "minday050503@gmail.com",
  LJ: "lazyylim@gmail.com",
  EJ: "ej7021@naver.com",
  EH: "dmsgn0127@icloud.com",
  SH: "tjgusqkr2021@gmail.com"
};
function ownerEmailForItem(item) {
  return ownerEmails[(item?.code || "").split("-")[0]] || "";
}
const supabaseConfig = window.SUPABASE_CONFIG || {};
let supabasePromise;
let soldStates = {};

function getSupabase() {
  if (!supabaseConfig.supabaseUrl || !supabaseConfig.supabaseAnonKey) {
    return Promise.reject(new Error('Supabase is not configured'));
  }
  if (!supabasePromise) {
    supabasePromise = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')
      .then(({ createClient }) => createClient(supabaseConfig.supabaseUrl, supabaseConfig.supabaseAnonKey));
  }
  return supabasePromise;
}

function displayTitle(item) {
  return item.catalogueTitle || item.name || item.captionCode || item.code;
}

function statusLabel(item) {
  const status = item.shopStatus || '';
  if (status.includes('고민')) return '고민 중';
  if (status.includes('판매')) return '판매 중';
  if (status.includes('나눔')) return '나눔 예정';
  if (status.includes('기부')) return '기부 예정';
  if (status.includes('양도')) return '양도 예정';
  return '판매 중';
}

function shopItemStatus(item) {
  return soldStates[item.id] ? '판매 완료' : statusLabel(item);
}

function shopCaption(text) {
  return (text || '')
    .replace(/\s*박물관에서\s*소장\s*후\s*[^.]*?(?:예정|될 예정)\.?/gu, '')
    .trim();
}

function archiveCard(item, collection = 'archive') {
  const code = item.captionCode || item.code;
  const title = displayTitle(item);
  const isShop = collection === 'shop';
  const badge = isShop ? `<span class="status-tag">${statusLabel(item)}</span>` : '';
  return `<a class="object-card archive-card ${isShop ? 'shop-card' : ''}" href="product.html?id=${encodeURIComponent(item.id)}&collection=${collection}" data-item-id="${item.id}" data-kind="${item.category}" data-search="${(item.category + ' ' + code + ' ' + item.code + ' ' + title).toLowerCase()}">
    <div class="object-art archive-art"><img class="archive-front" src="${item.front}" alt="${title} 앞면"><img class="archive-back" src="${item.back}" alt="${title} 뒷면"><span class="sold-indicator" aria-label="판매 완료" hidden></span></div>
    <div class="object-info"><div class="object-meta"><span>${title}</span><span>${code}</span></div><div class="product-tags">${badge}<span class="category-tag">${item.category}</span></div></div>
  </a>`;
}

function refreshCardSoldState(itemId, sold) {
  soldStates[itemId] = sold;
  document.querySelectorAll(`.object-card[data-item-id="${CSS.escape(itemId)}"]`).forEach((card) => {
    const mark = card.querySelector('.sold-indicator');
    const badge = card.querySelector('.status-tag');
    const item = shopItems.find((entry) => entry.id === itemId);
    if (mark) mark.hidden = !sold;
    if (badge && item) badge.textContent = shopItemStatus(item);
  });
  const item = shopItems.find((entry) => entry.id === itemId);
  const purchaseOption = [...document.querySelectorAll('#owner-item option')].find((option) => option.value === itemId);
  if (purchaseOption && item) {
    purchaseOption.textContent = displayTitle(item) + ' (' + item.code + ') · ' + shopItemStatus(item);
  }
}

async function loadSoldStates() {
  try {
    const client = await getSupabase();
    const { data, error } = await client.from('shop_sale_state').select('item_id,is_sold');
    if (error) throw error;
    (data || []).forEach(({ item_id, is_sold }) => refreshCardSoldState(item_id, is_sold));
  } catch (error) {
    console.info('판매 상태는 관리자 설정 후 표시됩니다.', error.message);
  }
}

const selectedGrid = document.querySelector('#selected-grid');
const archiveGrid = document.querySelector('#archive-grid');
if (selectedGrid) {
  const ordered = [...shopItems].sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), 'ko') || (a.captionCode || a.code).localeCompare(b.captionCode || b.code, 'ko', { numeric: true }));
  const visible = document.querySelector('.home-main') ? ordered.slice(0, 10) : ordered;
  selectedGrid.innerHTML = visible.map((item) => archiveCard(item, 'shop')).join('');
}
if (archiveGrid) {
  const ordered = [...archiveItems].sort((a, b) => displayTitle(a).localeCompare(displayTitle(b), 'ko') || a.code.localeCompare(b.code, 'ko', { numeric: true }));
  archiveGrid.innerHTML = ordered.map((item) => archiveCard(item, 'archive')).join('');
  if (document.querySelector('.home-main')) {
    const counts = {};
    const preview = ordered.filter((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
      return counts[item.category] <= 2;
    }).slice(0, 10);
    archiveGrid.innerHTML = preview.map((item) => archiveCard(item, 'archive')).join('');
  }
}

function setActiveNav() {
  const page = location.pathname.split('/').pop() || 'index.html';
  const collection = new URLSearchParams(location.search).get('collection');
  const active = page === 'product.html' ? (collection === 'shop' ? 'shop' : 'archiving') : page === 'archiving.html' || page === 'archiving-all.html' ? 'archiving' : page === 'shop.html' || page === 'shop-all.html' ? 'shop' : page === 'how.html' ? 'how' : '';
  document.querySelectorAll('.side-nav a').forEach((link) => {
    if (link.getAttribute('href') === `${active}.html`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}
setActiveNav();

document.querySelectorAll('.filter').forEach((button) => button.addEventListener('click', () => {
  const filters = button.closest('.filters');
  const grid = button.closest('.collection')?.querySelector('.object-grid');
  filters?.querySelectorAll('.filter').forEach((filter) => filter.classList.toggle('active', filter === button));
  grid?.querySelectorAll('.object-card').forEach((card) => {
    card.hidden = button.dataset.filter !== 'all' && card.dataset.kind !== button.dataset.filter;
  });
}));

const searchDialog = document.querySelector('.search-dialog');
const searchToggle = document.querySelector('.search-toggle');
if (searchDialog && searchToggle) {
  searchToggle.addEventListener('click', () => {
    searchDialog.showModal();
    searchToggle.setAttribute('aria-expanded', 'true');
    document.querySelector('#query')?.focus();
  });
  searchDialog.querySelector('.close')?.addEventListener('click', () => searchToggle.setAttribute('aria-expanded', 'false'));
  searchToggle.addEventListener('click', () => {
    const input = document.querySelector('#query');
    if (input) input.value = '';
    document.querySelectorAll('#selected-grid .object-card').forEach((card) => { card.hidden = false; });
  });
  function runSearch() {
    const query = document.querySelector('#query')?.value.trim().toLowerCase();
    if (!query) return;
    searchDialog.close();
    searchToggle.setAttribute('aria-expanded', 'false');
    if (!selectedGrid) {
      location.href = `archiving.html?q=${encodeURIComponent(query)}`;
      return;
    }
    document.querySelectorAll('#selected-grid .object-card').forEach((card) => { card.hidden = !card.dataset.search.includes(query); });
    document.querySelector('#shop')?.scrollIntoView({ behavior: 'smooth' });
  }
  document.querySelector('.submit-search')?.addEventListener('click', runSearch);
  document.querySelector('#query')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); runSearch(); }
  });
}

const archiveQuery = new URLSearchParams(location.search).get('q');
if (archiveQuery && archiveGrid) {
  archiveGrid.querySelectorAll('.object-card').forEach((card) => { card.hidden = !card.dataset.search.includes(archiveQuery.toLowerCase()); });
}

function statusTag(label, sold = false) {
  const span = document.createElement('span');
  span.className = `status-tag${sold ? ' sold-tag' : ''}`;
  span.textContent = sold ? '판매 완료' : label;
  return span;
}

function showAdminLoginDialog(client, onSuccess) {
  let dialog = document.querySelector('#admin-login-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'admin-login-dialog';
    dialog.className = 'search-dialog admin-login-dialog';
    dialog.innerHTML = `<form method="dialog"><button type="button" class="close" aria-label="닫기">×</button><label for="admin-email">관리자 로그인</label><p class="admin-login-note">관리자로 등록된 이메일로 로그인 링크를 보내드립니다.</p><div class="search-row"><input id="admin-email" type="email" autocomplete="email" placeholder="이메일 주소" required><button class="submit-search" type="submit">로그인 링크 받기</button></div><p class="admin-login-feedback" role="status"></p></form>`;
    document.body.append(dialog);
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.querySelector('form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = dialog.querySelector('#admin-email').value.trim();
      const feedback = dialog.querySelector('.admin-login-feedback');
      const submit = dialog.querySelector('.submit-search');
      submit.disabled = true;
      feedback.textContent = '로그인 링크를 보내는 중입니다.';
      try {
        const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: new URL('index.html', location.href).href } });
        if (error) throw error;
        feedback.textContent = '메일로 전송된 로그인 링크를 누르면 메인페이지로 돌아옵니다.';
      } catch {
        feedback.textContent = '로그인 링크를 보내지 못했습니다. 이메일 주소를 확인해 주세요.';
      } finally { submit.disabled = false; }
    });
  }
  dialog.showModal();
  onSuccess?.();
}

const homeAdminEntry = document.querySelector('.admin-entry');
if (homeAdminEntry) {
  let homeAdminClient;
  const refreshHomeAdminEntry = async (client) => {
    try {
      const { data, error } = await client.rpc('is_shop_admin');
      if (error) throw error;
      homeAdminEntry.textContent = data === true ? '판매 상태 관리' : '관리자 로그인';
      homeAdminEntry.dataset.admin = data === true ? 'true' : 'false';
    } catch {
      homeAdminEntry.textContent = '관리자 로그인';
      homeAdminEntry.dataset.admin = 'false';
    }
  };
  getSupabase().then(async (client) => {
    homeAdminClient = client;
    await refreshHomeAdminEntry(client);
    client.auth.onAuthStateChange((_event, session) => {
      if (session) refreshHomeAdminEntry(client);
      else {
        homeAdminEntry.textContent = '관리자 로그인';
        homeAdminEntry.dataset.admin = 'false';
      }
    });
  }).catch(() => {});
  homeAdminEntry.addEventListener('click', async () => {
    if (homeAdminEntry.dataset.admin === 'true') {
      location.href = 'shop-all.html';
      return;
    }
    homeAdminEntry.disabled = true;
    try {
      const client = homeAdminClient || await getSupabase();
      await refreshHomeAdminEntry(client);
      if (homeAdminEntry.dataset.admin === 'true') {
        location.href = 'shop-all.html';
        return;
      }
      showAdminLoginDialog(client);
    } catch {
      window.alert('로그인 서비스를 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    } finally { homeAdminEntry.disabled = false; }
  });
}

async function initializeShopAdmin(item, actions, cardCode) {
  let client;
  try { client = await getSupabase(); } catch { return; }
  const detailStatus = document.querySelector('.detail-title-row .product-tags');
  const soldMark = document.querySelector('#detail-art .sold-indicator');
  const setState = (sold) => {
    soldStates[item.id] = sold;
    refreshCardSoldState(item.id, sold);
    if (soldMark) soldMark.hidden = !sold;
    if (detailStatus) {
      detailStatus.replaceChildren(statusTag(statusLabel(item), sold));
    }
  };
  try {
    const { data, error } = await client.from('shop_sale_state').select('is_sold').eq('item_id', item.id).maybeSingle();
    if (error) throw error;
    setState(!!data?.is_sold);
  } catch { setState(false); }

  const renderAdmin = async () => {
    try {
      const { data, error } = await client.rpc('is_shop_admin');
      if (error) throw error;
      actions.querySelector('.admin-action')?.remove();
      if (data === true) {
        const soldButton = document.createElement('button');
        soldButton.type = 'button';
        soldButton.className = 'admin-action sold-toggle';
        soldButton.textContent = soldStates[item.id] ? '판매 완료 취소' : '판매 완료 처리';
        soldButton.addEventListener('click', async () => {
          soldButton.disabled = true;
          try {
            const { error: updateError } = await client.rpc('set_shop_item_sold', { p_item_id: item.id, p_is_sold: !soldStates[item.id] });
            if (updateError) throw updateError;
            setState(!soldStates[item.id]);
            soldButton.textContent = soldStates[item.id] ? '판매 완료 취소' : '판매 완료 처리';
          } catch { soldButton.textContent = '저장 오류'; }
          finally { soldButton.disabled = false; }
        });
        actions.append(soldButton);
      }
    } catch { /* Public visitors cannot query or invoke the private admin list. */ }
  };
  await renderAdmin();
  client.auth.onAuthStateChange(() => { renderAdmin(); });
  if (cardCode) loadSoldStates();
}

const productId = new URLSearchParams(location.search).get('id');
const archiveProduct = archiveItems.find((item) => item.id === productId);
const detailRoot = document.querySelector('#detail-art');
if (archiveProduct && detailRoot) {
  const collection = new URLSearchParams(location.search).get('collection');
  const isShopProduct = collection === 'shop' && archiveProduct.shopEligible;
  const code = archiveProduct.captionCode || archiveProduct.code;
  const title = displayTitle(archiveProduct);
  document.body.classList.add(isShopProduct ? 'shop-product' : 'archive-product');
  const breadcrumb = document.querySelector('.product-breadcrumb');
  breadcrumb.href = isShopProduct ? 'shop.html' : 'archiving.html';
  breadcrumb.innerHTML = `${isShopProduct ? 'shop' : 'archiving'} <span>›</span> <span>${archiveProduct.category}</span>`;
  document.querySelector('#detail-category-title').textContent = title;
  detailRoot.innerHTML = `<img src="${archiveProduct.front}" alt="${title}"><span class="sold-indicator" aria-label="판매 완료" hidden></span>`;
    document.querySelector('.detail-description').textContent = shopCaption(archiveProduct.description);
  const meta = document.createElement('div');
  meta.className = 'archive-detail-meta';
  if (isShopProduct) {
    const facts = [
      ['카테고리', archiveProduct.category],
      ['크기', archiveProduct.size || '도록에 크기 정보 없음'],
      ['기록 시기', archiveProduct.period],
      ['출처·재질·색', archiveProduct.materials]
    ].filter(([, value]) => value);
    meta.innerHTML = facts.map(([label, value]) => `<div class="detail-fact"><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    document.querySelector('.detail-description').before(Object.assign(document.createElement('h2'), { className: 'caption-heading', textContent: '캡션' }));
    document.querySelector('.detail-description').after(meta);
    const purchaseLink = document.createElement('a');
    purchaseLink.className = 'purchase-contact-link';
    purchaseLink.href = `how.html?item=${encodeURIComponent(archiveProduct.id)}`;
    purchaseLink.textContent = '구매 문의 메일 작성하기 ↗';
    meta.after(purchaseLink);
    document.querySelector('#detail-tags').replaceChildren(statusTag(statusLabel(archiveProduct)));
    const actions = document.querySelector('.detail-actions');
    actions.replaceChildren();
    initializeShopAdmin(archiveProduct, actions, code);
  } else {
    const facts = [['크기', archiveProduct.size], ['기록 시기', archiveProduct.period], ['출처·재질·색', archiveProduct.materials]].filter(([, value]) => value);
    meta.innerHTML = facts.map(([label, value]) => `<div class="detail-fact"><dt>${label}</dt><dd>${value}</dd></div>`).join('');
    document.querySelector('.detail-description').after(meta);
  }
}

const detailBack = document.querySelector('.detail-back');
if (detailRoot && !detailBack) {
  const back = document.createElement('a');
  const referrer = (() => { try { return document.referrer && new URL(document.referrer).origin === location.origin ? document.referrer : ''; } catch { return ''; } })();
  back.className = 'detail-back';
  back.href = referrer || (new URLSearchParams(location.search).get('collection') === 'archive' ? 'archiving.html' : 'shop.html');
  back.textContent = '← 뒤로';
  document.querySelector('.product-breadcrumb')?.before(back);
}

const purchaseEmailForm = document.querySelector('#purchase-email-form');
if (purchaseEmailForm) {
  const ownerSelect = purchaseEmailForm.querySelector('#owner-email');
  const itemSelect = purchaseEmailForm.querySelector('#owner-item');
  const initialItemId = new URLSearchParams(location.search).get('item');
  const eligibleItems = shopItems.filter((item) => ownerEmailForItem(item));

  Object.entries(ownerEmails).forEach(([owner, email]) => {
    const option = document.createElement('option');
    option.value = email;
    option.textContent = `${owner} — ${email}`;
    ownerSelect.append(option);
  });

  const populateItems = (selectedOwner = ownerSelect.value, selectedId = '') => {
    itemSelect.replaceChildren(new Option('상품을 선택하세요', ''));
    eligibleItems
      .filter((item) => !selectedOwner || ownerEmailForItem(item) === selectedOwner)
      .forEach((item) => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = displayTitle(item) + ' (' + item.code + ') · ' + shopItemStatus(item);
        itemSelect.append(option);
      });
    if (selectedId && eligibleItems.some((item) => item.id === selectedId && (!selectedOwner || ownerEmailForItem(item) === selectedOwner))) {
      itemSelect.value = selectedId;
    }
  };

  const initialItem = eligibleItems.find((item) => item.id === initialItemId);
  if (initialItem) ownerSelect.value = ownerEmailForItem(initialItem);
  populateItems(ownerSelect.value, initialItem?.id || '');

  ownerSelect.addEventListener('change', () => {
    const selectedItem = eligibleItems.find((item) => item.id === itemSelect.value);
    const keepSelection = selectedItem && ownerEmailForItem(selectedItem) === ownerSelect.value ? selectedItem.id : '';
    populateItems(ownerSelect.value, keepSelection);
  });

  itemSelect.addEventListener('change', () => {
    const selectedItem = eligibleItems.find((item) => item.id === itemSelect.value);
    if (selectedItem) ownerSelect.value = ownerEmailForItem(selectedItem);
  });

  purchaseEmailForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const item = eligibleItems.find((entry) => entry.id === itemSelect.value);
    const email = ownerSelect.value;
    if (!item || !email || ownerEmailForItem(item) !== email) return;

    const buyerName = purchaseEmailForm.querySelector('#buyer-name').value.trim();
    const buyerEmail = purchaseEmailForm.querySelector('#buyer-email').value.trim();
    const offerPrice = Number(purchaseEmailForm.querySelector('#offer-price').value);
    const note = purchaseEmailForm.querySelector('#purchase-note').value.trim();
    const gmailWindow = window.open('about:blank', '_blank');
    if (gmailWindow) gmailWindow.opener = null;
    const code = item.captionCode || item.code;
    const orderDate = new Date().toLocaleDateString('ko-KR');
    const formattedPrice = offerPrice.toLocaleString('ko-KR') + '원';
    const sections = [
      ['구매 희망 상품', displayTitle(item) + ' (' + code + ')'],
      ['상품 상태', shopItemStatus(item)],
      ['상품 소유자 이메일', email],
      ['구매자 이름', buyerName],
      ['구매자 이메일', buyerEmail],
      ['제안 가격', formattedPrice],
      ['추가 메시지', note || '(없음)']
    ];

    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 100;
    let ctx = canvas.getContext('2d');
    const wrapText = (text, font, maxWidth) => {
      ctx.font = font;
      return String(text).split(/\r?\n/).flatMap((paragraph) => {
        const chars = Array.from(paragraph);
        if (!chars.length) return [''];
        const lines = [];
        let line = '';
        chars.forEach((char) => {
          if (line && ctx.measureText(line + char).width > maxWidth) {
            lines.push(line);
            line = char;
          } else {
            line += char;
          }
        });
        lines.push(line);
        return lines;
      });
    };
    const rows = sections.map(([label, value]) => ({
      label,
      lines: wrapText(value, '30px "Gowun Batang", serif', 1024)
    }));
    canvas.height = 330 + rows.reduce((height, row) => height + 96 + row.lines.length * 46, 0) + 92;
    ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#d52d2d';
    ctx.beginPath();
    ctx.arc(1080, 90, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#555555';
    ctx.font = '20px "Gowun Batang", serif';
    ctx.fillText('FORGOTTEN MATTERS', 84, 96);
    ctx.fillStyle = '#111111';
    ctx.font = '48px "Gowun Batang", serif';
    ctx.fillText('구매 주문서', 84, 205);
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(84, 254);
    ctx.lineTo(1116, 254);
    ctx.stroke();

    let y = 310;
    rows.forEach((row) => {
      ctx.fillStyle = '#777777';
      ctx.font = '20px "Gowun Batang", serif';
      ctx.fillText(row.label, 84, y);
      y += 42;
      ctx.fillStyle = '#111111';
      ctx.font = '30px "Gowun Batang", serif';
      row.lines.forEach((line) => {
        ctx.fillText(line, 84, y);
        y += 46;
      });
      y += 24;
      ctx.strokeStyle = '#e2e2e2';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(84, y);
      ctx.lineTo(1116, y);
      ctx.stroke();
      y += 30;
    });
    ctx.fillStyle = '#777777';
    ctx.font = '18px "Gowun Batang", serif';
    ctx.fillText('작성일  ' + orderDate, 84, canvas.height - 48);

    const filename = 'order-' + item.code + '-' + new Date().toISOString().slice(0, 10) + '.png';
    const download = document.createElement('a');
    download.href = canvas.toDataURL('image/png');
    download.download = filename;
    document.body.append(download);
    download.click();
    download.remove();

    const subject = encodeURIComponent('[구매 문의] ' + displayTitle(item) + ' (' + code + ')');
    const body = encodeURIComponent([
      '안녕하세요. 아래 상품의 구매를 희망합니다.',
      '',
      '상품: ' + displayTitle(item) + ' (' + code + ')',
      '구매자 이름: ' + buyerName,
      '구매자 이메일: ' + buyerEmail,
      '제안 가격: ' + formattedPrice,
      '',
      '주문서 이미지 파일을 첨부해 주세요: ' + filename,
      '',
      '추가 메시지:',
      note || '(없음)'
    ].join('\n'));
    purchaseEmailForm.querySelector('.purchase-email-feedback').textContent = '주문서를 저장했습니다. Gmail에서 다운로드한 PNG를 첨부해 보내 주세요.';
    const gmailUrl = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(email) + '&su=' + subject + '&body=' + body;
    if (gmailWindow) gmailWindow.location.href = gmailUrl;
    else window.location.href = gmailUrl;
  });
}
loadSoldStates();
