// Taobao/Tmall барааны хуудсан дээр (таны нэвтэрсэн browser-т) ажиллаж, өгөгдлийг JSON болгон хуулна.
// Taobao-гийн HTML бүтэц байнга өөрчлөгддөг тул олон аргаар хайж үзнэ. Олдоогүйг admin form дээр гараар бөглөнө.
// Зөвхөн хуудаснаас уншина: юу ч илгээхгүй, өөр сайт руу хүсэлт явуулахгүй.
//
// Compiler туслах функц (жишээ нь __name) оруулахгүйн тулд энгийн JS текстээр бичсэн.
// Template literal (`...${}`) хэрэглэхгүй: энэ файл өөрөө String.raw дотор байгаа.
const SOURCE = String.raw`(function(){
var q=function(s){return document.querySelector(s)};
var text=function(el){return el&&el.innerText?el.innerText.trim():''};
var all=function(s,root){return Array.prototype.slice.call((root||document).querySelectorAll(s))};
var uniq=function(a){return a.filter(function(x,i){return a.indexOf(x)===i})};
var title=text(q('h1'))||text(q('[class*="mainTitle"]'))||text(q('[class*="ItemTitle"]'))||document.title.replace(/[-_|].*(淘宝|天猫|tmall|taobao).*$/i,'').trim();
var prices=all('[class*="highlightPrice"] [class*="text"],[class*="priceText"],[class*="Price--priceText"],.tb-rmb-num,[class*="price"] [class*="text"]').map(function(e){var m=text(e).match(/\d+(?:\.\d+)?/);return m?parseFloat(m[0]):NaN}).filter(function(n){return n>0});
var priceCny=prices.length?prices[0]:null;
var srcOf=function(i){return i.currentSrc||i.src||i.getAttribute('data-src')||''};
var clean=function(s){return s.replace(/(\.(?:jpe?g|png|webp|gif))(?:[._].*)?$/i,'$1')};
var isProduct=function(s){return /alicdn\.com\/(imgextra|bao\/uploaded)/.test(s)&&!/-tps-\d+-\d+\.|-rate\.|tbbala|avatar/i.test(s)};
var gallery=all('[class*="PicGallery"],[class*="picGallery"],[class*="thumbnail"],[class*="Thumbnail"],[class*="mainPic"],[class*="MainPic"],#J_UlThumb');
var skuImgs=all('[class*="valueItem"] img,[class*="skuItem"] img');
var picked=gallery.reduce(function(acc,g){return acc.concat(all('img',g))},[]).concat(skuImgs).map(srcOf).filter(isProduct);
if(picked.length===0){picked=all('img').map(srcOf).filter(isProduct)}
var images=uniq(picked.map(clean)).slice(0,10);
var groupEls=all('[class*="skuItem"],[class*="SkuItem"],.tb-prop');
groupEls=groupEls.filter(function(g){return !groupEls.some(function(o){return o!==g&&o.contains(g)})});
var firstLine=function(s){return s.split('\n')[0].trim()};
var bgOf=function(el){var m=el&&el.getAttribute('style')&&el.getAttribute('style').match(/url\(["']?([^"')]+)/);return m?m[1]:''};
var skuImgOf=function(v){var box=v.closest('[class*="valueItem"]:not([class*="valueItemText"]),dd li')||v;var im=box.querySelector('img');
var cands=im?[im.getAttribute('data-src'),im.currentSrc,im.src]:[bgOf(box),bgOf(box.querySelector('a,span'))];
for(var k=0;k<cands.length;k++){var s=cands[k]||'';if(s.indexOf('//')===0)s='https:'+s;s=clean(s);if(isProduct(s))return s}return ''};
var options=groupEls.map(function(g){
var vt=all('[class*="valueItemText"]',g);
var seen={};var vs=[];
(vt.length?vt:all('[class*="valueItem"],dd li',g)).forEach(function(v){var t=firstLine(text(v));if(!t||seen[t])return;seen[t]=1;var im=skuImgOf(v);vs.push(im?{value:t,image:im}:t)});
return{name:firstLine(text(g.querySelector('[class*="labelText"]')||g.querySelector('[class*="ItemLabel"],dt'))).replace(/[:：]$/,''),values:vs}
}).filter(function(o){return o.name&&o.values.length});
var skuImgCount=options.reduce(function(n,o){return n+o.values.filter(function(v){return typeof v==='object'}).length},0);
var seller=firstLine(text(q('[class*="shopName"]'))||text(q('.tb-shop-name')));
var isSize=function(s){return /^(XXXS|XXS|XS|S|M|L|XL|XXL|XXXL|[2-7]XL|均码|F|\d{2,3}(\/\d{2,3}[A-Z]?)?)$/i.test(s)};
var isNum=function(s){return /^\d+(\.\d+)?([-~–]\d+(\.\d+)?)?$/.test(s)};
var fromLines=function(lines){var h=[],i=0,rows=[];
while(i<lines.length&&!isSize(lines[i])&&h.length<10){h.push(lines[i]);i++}
if(h.length<2)return null;
while(i+h.length<=lines.length&&rows.length<40){var row=lines.slice(i,i+h.length);if(!isSize(row[0])||!row.slice(1).every(isNum))break;rows.push(row);i+=h.length}
return rows.length?{columns:h,rows:rows}:null};
var tables=all('table').map(function(t){var rs=all('tr',t).map(function(tr){return all('th,td',tr).map(text)}).filter(function(r){return r.length>1});
return rs.length>1&&/尺码|腰围|胸围|衣长|脚长/.test(rs[0].join(''))?{columns:rs[0],rows:rs.slice(1,41)}:null}).filter(Boolean);
var END=/^(买家尺码参考|查看完整尺码|图文详情|身高体重对照表|尺码信息|用户评价)$/;
var fromText=document.body.innerText.split('尺寸表').slice(1).map(function(seg){var out=[];var ls=seg.split('\n');for(var k=0;k<ls.length&&out.length<500;k++){var l=ls[k].trim();if(!l)continue;if(END.test(l))break;out.push(l)}return fromLines(out)}).filter(Boolean);
var sizeTable=tables.concat(fromText).sort(function(a,b){return b.rows.length-a.rows.length})[0]||null;
var lazySrc=function(i){return i.getAttribute('data-src')||i.getAttribute('data-ks-lazyload')||i.getAttribute('data-original')||i.getAttribute('data-lazyload')||i.currentSrc||i.src||''};
var heads=all('div,span,h2,h3,a,li').filter(function(e){return e.childElementCount===0&&text(e)==='图文详情'});
var head=heads[heads.length-1];
var after=head?all('img').filter(function(i){return head.compareDocumentPosition(i)&Node.DOCUMENT_POSITION_FOLLOWING}):[];
var descImgs=after.concat(all('#J_DivItemDesc img,#description img,[class*="descV8"] img,[class*="desc-root"] img,[class*="DescContent"] img'));
var gal={};images.forEach(function(s){gal[s]=1});
var detailImages=uniq(descImgs.map(lazySrc).filter(isProduct).map(clean)).filter(function(s){return !gal[s]}).slice(0,30);
var json=JSON.stringify({source:'anime-shop-bookmarklet',url:location.href,title:title,priceCny:priceCny,images:images,detailImages:detailImages,options:options,seller:seller,sizeTable:sizeTable});
var msg='Хуулсан: '+title.slice(0,40)+'\n¥'+(priceCny==null?'?':priceCny)+', '+images.length+' зураг, '+detailImages.length+' дэлгэрэнгүй зураг, '+options.length+' сонголт ('+skuImgCount+' нь зурагтай), хэмжээний хүснэгт: '+(sizeTable?sizeTable.rows.length+' мөр':'алга')+'.'+(detailImages.length<3?'\nДэлгэрэнгүй зураг цөөн бол хуудсыг доош нь хүртэл гүйлгээд дахин дарна уу.':'')+'\nAdmin > Taobao импорт хуудсанд тавина уу.';
var fallback=function(){prompt('Доорх текстийг хуулна уу:',json)};
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(json).then(function(){alert(msg)},fallback)}else{fallback()}
})()`

/** Bookmark-ийн URL болгон хадгалах код */
export const BOOKMARKLET_CODE = `javascript:${encodeURIComponent(SOURCE.replace(/\n/g, ''))}`
