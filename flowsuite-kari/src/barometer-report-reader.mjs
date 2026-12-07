import {csvGrid} from './barometer-report-import.mjs';
export async function readFinancialFile(file){
 if(!file?.size||file.size>10485760)throw Error('Choose a report up to 10 MB.');
 const ext=file.name.split('.').at(-1).toLowerCase();
 if(['csv','txt'].includes(ext))return[{name:file.name,rows:csvGrid(await file.text())}];
 if(ext==='xlsx'){
  const {default:ExcelJS}=await import('exceljs');const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await file.arrayBuffer());
  return workbook.worksheets.map(sheet=>{const rows=[];sheet.eachRow({includeEmpty:true},row=>rows.push(Array.from({length:Math.min(sheet.columnCount,60)},(_,i)=>{const c=row.getCell(i+1);const v=c.value;return v?.formula?v.result??'':v?.richText?v.richText.map(t=>t.text).join(''):v?.text??v??''})));return{name:sheet.name,rows:rows.slice(0,5000)}});
 }
 if(ext==='pdf'){
  const pdfjs=await import('pdfjs-dist');pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).href;
  const loading=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false}),pdf=await loading.promise;
  try{if(pdf.numPages>100)throw Error('Choose a report of 100 pages or fewer.');const pages=[];
   for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),text=await page.getTextContent(),lines=[];
    for(const item of text.items){if(!('str'in item)||!item.str.trim())continue;let line=lines.find(l=>Math.abs(l.y-item.transform[5])<2);if(!line){line={y:item.transform[5],items:[]};lines.push(line)}line.items.push(item)}
    const rows=lines.sort((a,b)=>b.y-a.y).map(l=>{const items=l.items.sort((a,b)=>a.transform[4]-b.transform[4]),cells=[];let cell='',end=-Infinity;for(const v of items){if(v.transform[4]-end>12&&cell){cells.push(cell);cell=''}cell+=(cell?' ':'')+v.str;end=v.transform[4]+v.width}if(cell)cells.push(cell);return cells});
    pages.push({name:'Page '+i,rows});
   }if(!pages.some(p=>p.rows.length))throw Error('This is a scanned image PDF. Use an Excel/CSV export or a searchable PDF.');return pages;
  }finally{if(typeof loading.destroy==='function')await loading.destroy()}
 }
 throw Error('Use a searchable PDF, XLSX, CSV or text report.');
}
