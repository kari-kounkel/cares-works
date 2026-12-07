export function confirmOperationalVoid(invoice,dialogs=window){
 const number=String(invoice.number||invoice.invoice_number||'');
 if(!number)throw Error('The saved invoice number is required before voiding.');
 const amount=Number(invoice.total_cents??Math.round(Number(invoice.amount||0)*100));
 const total=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(amount/100);
 const customer=invoice.customer_name||invoice.customer||'No customer';
 if(!dialogs.confirm('1 of 3: Void invoice #'+number+' for '+customer+' ('+total+')?'))return null;
 if(!dialogs.confirm('2 of 3: The ordinary screen will show only #'+number+' and VOID. The original details remain in private history. Continue?'))return null;
 const expected='VOID '+number;
 const typed=dialogs.prompt('3 of 3: Type '+expected+' to finish voiding this invoice.');
 if(typed!==expected){if(typed!==null)dialogs.alert('Not voided. The confirmation must match '+expected+'.');return null;}
 return {first:true,second:true,typed};
}
