export default function BankPdfInstructions({accountName='',past=false}){
 const citi=/citi/i.test(accountName),cortrust=/cortrust/i.test(accountName);
 return <div data-bank-pdf-instructions>
  {accountName&&<p><b>Selected account:</b> {accountName}</p>}
  <b>{citi?'Citi':cortrust?'CorTrust':'Bank'} statement download</b>
  {citi?<ol><li>Log in to Citi.</li><li>Click the card/account you want before opening statements.</li><li>Click View Statements.</li><li>For earlier months, click View All Statements and choose the statement you need.</li><li>Click Download. Keep the default Downloads folder.</li></ol>:cortrust?<ol><li>Log in to CorTrust.</li><li>Click the bank account you want before opening statements.</li><li>Click Electronic Statements.</li><li>Click I Agree, then OK on the enrollment confirmation.</li><li>Click Filter, then Download. Keep the default Downloads folder.</li></ol>:<ol><li>Log in to your bank.</li><li>Select the bank/card account before opening Statements.</li><li>Choose the statement month and download the PDF to Downloads.</li></ol>}
  <b>Upload into ProGraphics</b><ol><li>Choose the same bank/card account in ProGraphics.</li><li>{past?'Close these instructions and use Attach PDF beside the saved statement date.':'Click Choose statement below.'}</li><li>Click Downloads on the left of the file window.</li><li>Select the matching statement PDF and click Open.</li></ol>
 </div>;
}
export function BankPdfHelpDialog({accountName,onClose,colors:N,buttonStyle}){
 return <div role="dialog" aria-label="Statement download instructions" onKeyDown={e=>{if(e.key==='Escape')onClose()}} style={{position:'fixed',inset:0,zIndex:250,background:'rgba(10,10,20,.5)',display:'flex',alignItems:'center',justifyContent:'center',padding:20}}><section style={{background:N.white,color:N.ink,borderRadius:12,padding:24,maxWidth:620,width:'100%',maxHeight:'85vh',overflowY:'auto'}}><h2>Statement PDF instructions</h2><BankPdfInstructions accountName={accountName} past/><button autoFocus onClick={onClose} style={buttonStyle(N.blueDark)}>Close</button></section></div>;
}
