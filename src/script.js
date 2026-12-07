const SERVER_URL = '/fcgi-bin/hello-world.jar';
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const form = document.getElementById('point-form');
const errorElement = document.getElementById('y-error');
const tbody = document.getElementById('results-body');
const clearButton = document.getElementById('clear-button');

const statusElement = document.getElementById('server-status');
const pingElement = document.getElementById('server-ping');
const workTimeElement = document.getElementById('server-work-time');
const totalTimeElement = document.getElementById('server-total-time');

const SCALE = 40;
const centerX = canvas.width / 2;
const centerY = canvas.height / 2;
let history = [];
let currentR = 3;

function makeSingleChoice(name) {
    const boxes = document.querySelectorAll(`input[name="${name}"]`);
    boxes.forEach(box => box.addEventListener('change', () => {
        if (box.checked) boxes.forEach(other => { if (other !== box) other.checked = false; });
    }));
}

function selectedValue(name) {
    const box = document.querySelector(`input[name="${name}"]:checked`);
    return box ? Number(box.value) : null;
}

function drawGraph() {
    const r = currentR;
    const unit = SCALE;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = 'rgba(126, 126, 222, 0.4)';
    ctx.strokeStyle = '#243bbf';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(centerX - r * unit, centerY - (r / 2) * unit, r * unit, (r / 2) * unit);
    ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX + (r / 2) * unit, centerY);
    ctx.lineTo(centerX, centerY - (r / 2) * unit);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, r * unit, 0, Math.PI / 2, false);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = '#2d3748';
    ctx.fillStyle = '#2d3748';
    ctx.lineWidth = 1.5;
    ctx.font = '13px sans-serif';
    ctx.beginPath(); ctx.moveTo(12, centerY); ctx.lineTo(canvas.width - 12, centerY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(canvas.width - 12, centerY); ctx.lineTo(canvas.width - 20, centerY - 5); ctx.lineTo(canvas.width - 20, centerY + 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(centerX, canvas.height - 12); ctx.lineTo(centerX, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(centerX, 12); ctx.lineTo(centerX - 5, 20); ctx.lineTo(centerX + 5, 20); ctx.fill();
    ctx.fillText('x', canvas.width - 20, centerY - 9);
    ctx.fillText('y', centerX + 9, 20);

    for (let i = -r; i <= r; i++) {
        if (i === 0) continue;
        const px = centerX + i * unit;
        const py = centerY - i * unit;
        ctx.beginPath(); ctx.moveTo(px, centerY - 4); ctx.lineTo(px, centerY + 4); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(centerX - 4, py); ctx.lineTo(centerX + 4, py); ctx.stroke();
        if (i !== r && i !== r / 2) ctx.fillText(String(i), px - 4, centerY + 17);
        ctx.fillText(String(i), centerX + 8, py + 4);
    }
    ctx.fillText('R', centerX + r * unit - 4, centerY + 17);
    ctx.fillText('R/2', centerX + r * unit / 2 - 12, centerY + 17);

    history.forEach(point => drawPoint(point));
}

function drawPoint(point) {
    const step = SCALE / currentR; 
    const px = centerX + point.x * step;
    const py = centerY - point.y * step;
    
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = point.isHit ? '#238636' : '#d1242f';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
}

function renderTable() {
    tbody.replaceChildren();
    history.forEach(point => {
        const row = document.createElement('tr');
        const values = [point.x, point.y, point.r, point.isHit ? 'Да' : 'Нет',
            new Date(point.currentTime).toLocaleString(), Number(point.workTime).toFixed(3)];
        values.forEach((value, index) => {
            const cell = document.createElement('td');
            cell.textContent = String(value);
            if (index === 3) cell.className = point.isHit ? 'hit-true' : 'hit-false';
            row.appendChild(cell);
        });
        tbody.appendChild(row);
    });
}

async function request(url, options = {}) {
    const start = performance.now(); 
    const response = await fetch(url, { cache: 'no-store', ...options });
    const text = await response.text();
    const end = performance.now(); 
    
    let data;
    try { data = text ? JSON.parse(text) : null; }
    catch { throw new Error('Сервер вернул некорректный JSON'); }
    if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`);
    
    return { ...data, networkTime: end - start };
}

async function loadHistory() {
    try {
        const records = await request(SERVER_URL);
        history = Array.isArray(records) ? records : [];
        renderTable();
        drawGraph();
        errorElement.textContent = '';
        
        statusElement.textContent = 'Доступен';
        statusElement.style.color = 'green';
    } catch (error) {
        errorElement.textContent = `Не удалось загрузить историю: ${error.message}`;
        statusElement.textContent = 'Недоступен';
        statusElement.style.color = 'red';
    }
}

form.addEventListener('submit', async event => {
    event.preventDefault();
    errorElement.textContent = '';
    
    const rawX = document.getElementById('x-input').value.trim().replace(',', '.');
    if (!/^-?(?:0|[1-9]\d?)(?:\.\d{1,2})?$/.test(rawX)) {
        errorElement.textContent = 'X должен быть числом с не более чем 2 знаками после точки';
        return;
    }
    const x = Number(rawX);
    if (!Number.isFinite(x) || x < -3 || x > 3) {
        errorElement.textContent = 'X должен находиться в диапазоне [-3; 3]';
        return;
    }
    const y = selectedValue('y');
    if (y === null) {
        errorElement.textContent = 'Выберите значение Y';
        return;
    }
    const r = selectedValue('radio');
    if (r === null) {
        errorElement.textContent = 'Выберите значение R';
        return;
    }
    currentR = r;
    
    try {
        const record = await request(SERVER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
            body: new URLSearchParams({ x: String(x), y: String(y), r: String(currentR) })
        });
        
        history.push(record);
        renderTable();
        drawGraph();
        
        statusElement.textContent = 'Доступен';
        statusElement.style.color = 'green';
        
        const serverTime = Number(record.workTime);
        const networkTime = record.networkTime - serverTime;
        
        pingElement.textContent = Math.max(0, networkTime).toFixed(1);
        workTimeElement.textContent = serverTime.toFixed(3);
        totalTimeElement.textContent = record.networkTime.toFixed(1);
        
    } catch (error) {
        errorElement.textContent = `Ошибка: ${error.message}`;
        statusElement.textContent = 'Недоступен';
        statusElement.style.color = 'red';
    }
});

makeSingleChoice('y');
makeSingleChoice('radio');

document.querySelectorAll('input[name="radio"]').forEach(box => {
    box.addEventListener('change', () => {
        const r = selectedValue('radio');
        if (r !== null) {
            currentR = r;
            drawGraph();
        }
    });
});

clearButton.addEventListener('click', async () => {
    try {
        await request(SERVER_URL, { method: 'DELETE' });
        history = [];
        renderTable();
        drawGraph();
        errorElement.textContent = '';
        
        statusElement.textContent = 'Доступен';
        statusElement.style.color = 'green';
    } catch (error) {
        errorElement.textContent = `Не удалось очистить историю: ${error.message}`;
        statusElement.textContent = 'Недоступен';
        statusElement.style.color = 'red';
    }
});

canvas.addEventListener('click', async event => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * canvas.width / rect.width;
    const py = (event.clientY - rect.top) * canvas.height / rect.height;
    const x = Math.round(((px - centerX) / SCALE) * 100) / 100;
    const y = Math.max(-5, Math.min(3, Math.round((centerY - py) / SCALE)));
    
    if (x < -3 || x > 3) {
        errorElement.textContent = 'X должен находиться в диапазоне [-3; 3]';
        return;
    }
    
    let val = x.toFixed(2);
    if (val === '-0.00') val = '0.00';
    document.getElementById('x-input').value = val.replace(/\.?0+$/, '');
    
    document.querySelectorAll('input[name="y"]').forEach(box => { box.checked = Number(box.value) === y; });
    form.requestSubmit();
});

loadHistory();