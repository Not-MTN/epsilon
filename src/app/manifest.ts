import type {MetadataRoute} from 'next';
export default function manifest():MetadataRoute.Manifest{
  return{
    name:'اپسیلون',short_name:'اپسیلون',description:'فهم عمیق، تسلط واقعی',lang:'fa',dir:'rtl',start_url:'/',
    display:'standalone',background_color:'#F6F5F1',theme_color:'#2554EB',
    icons:[{src:'/icon.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}],
  };
}
