
const CSV_URL = 'foi_requests.csv';              // path to your file
const TARGET = '#csv-table';             // where the table goes

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { inQuotes = false; }
      else { field += c; }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;   // Windows line endings
      row.push(field); field = '';
      rows.push(row); row = [];
    } else {
      field += c;
    }
  }
  // Last field/row if the file doesn't end with a newline
  if (field !== '' || row.length) { row.push(field); rows.push(row); }

  return rows.filter(r => r.some(cell => cell.trim() !== ''));   // drop blank lines
}

// Build a <table> from rows. First row becomes the header.
// textContent is used (not innerHTML), so cell values can't inject HTML.
function buildTable(rows) {
  const table = document.createElement('table');
  const [head, ...body] = rows;

  const thead = table.createTHead().insertRow();
  head.forEach(text => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = text;
    thead.appendChild(th);
  });

  const tbody = table.createTBody();
  body.forEach(r => {
    const tr = tbody.insertRow();
    r.forEach(text => { tr.insertCell().textContent = text; });
  });

  return table;
}

async function loadTable() {
  const target = document.querySelector(TARGET);
  try {
    const res = await fetch(CSV_URL);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const rows = parseCSV(await res.text());
    target.replaceChildren(buildTable(rows));
  } catch (err) {
    target.textContent = 'Could not load the table.';
    console.error('CSV load failed:', err);
  }
}

loadTable();