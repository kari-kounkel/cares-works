import React,{useId} from 'react';
// Viewport displays the infinity portion of the original transparent CARES asset.
// The source image, colors and proportions remain unchanged.
export default function CaresInfinity({className='',label='CARES neon infinity logo'}){const clip='cares-infinity-'+useId().replace(/:/g,'');return <svg className={'cares-infinity '+className} viewBox="0 0 500 310" role="img" aria-label={label}><defs><clipPath id={clip} clipPathUnits="userSpaceOnUse"><rect width="500" height="310"/></clipPath></defs><image href="/assets/cares-documents-v1/cares-neon-original.png" width="500" height="500" clipPath={'url(#'+clip+')'}/></svg>}
