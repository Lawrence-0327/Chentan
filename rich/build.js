import {Editor,Node,Mark,Extension} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import {TableKit} from '@tiptap/extension-table'
const reference=Node.create({
  name:'reference',group:'inline',inline:true,atom:true,
  addAttributes(){return {id:{default:''}}},
  renderHTML({node}){
    const id=node.attrs.id,name=this.options.lookup(id)
    return ['span',{'data-ref':id,class:name?'ref':'ref lost',role:'link',tabindex:'0'},name||'已删除']
  }
})
const safeFont=f=>typeof f==='string'&&/^[\p{L}0-9 _-]{1,60}$/u.test(f)?f:''
const ink=Mark.create({
 name:'ink',
 addAttributes(){return {color:{default:null},size:{default:null},face:{default:null}}},
 renderHTML({mark}){
  const {color,size,face}=mark.attrs
  return ['span',{style:[color==='red'?'color:#c32929':'',size>0&&size<=160?'font-size:'+Number(size)+'pt':'',safeFont(face)?'font-family:'+safeFont(face):''].join(';')},0]
 }
})
const layout=Extension.create({
 name:'layout',
 addGlobalAttributes(){
  const attr=(name,rule)=>({default:null,keepOnSplit:true,renderHTML:a=>({style:rule(a[name])})})
  return [{types:['paragraph','heading'],attributes:{
   align:attr('align',v=>['left','right','center','justify'].includes(v)?'text-align:'+v:''),
   indent:attr('indent',v=>v?'text-indent:2em':''),
   left:attr('left',v=>v?'margin-left:'+Number(v)+'pt':''),
   right:attr('right',v=>v?'margin-right:'+Number(v)+'pt':''),
   before:attr('before',v=>v?'margin-top:'+Number(v)+'pt':''),
   after:attr('after',v=>v?'margin-bottom:'+Number(v)+'pt':''),
   spacing:attr('spacing',v=>v&&/^\d+(\.\d+)?(pt)?$/.test(v)?'line-height:'+v:'')
  }}]
 }
})
const illustration=Node.create({
  name:'illustration',group:'block',atom:true,draggable:true,
  addAttributes(){return {id:{default:''},width:{default:75},align:{default:'center'}}},
  renderHTML({node}){const {width,align}=node.attrs;return ['img',{'data-image':node.attrs.id,src:this.options.image(node.attrs.id),alt:'插图',style:'display:block;height:auto;width:'+Math.max(5,Math.min(100,+width||75))+'%;margin:1em '+(align==='left'?'auto 1em 0':align==='right'?'0 1em auto':'auto')}]}
})
window.createWriter=({element,content,lookup,image,editable,change,paste,keys})=>new Editor({
  element,content,editable,enableContentCheck:true,
  extensions:[StarterKit.configure({heading:{levels:[1,2,3]},link:{
    autolink:false,openOnClick:false,linkOnPaste:false,isAllowedUri:url=>/^https?:\/\//i.test(url),
    HTMLAttributes:{target:'_blank',rel:'noopener noreferrer'}
  }}),ink,layout,TableKit.configure({table:{resizable:true}}),reference.configure({lookup}),illustration.configure({image})],
  editorProps:{handleKeyDown:(v,e)=>keys?.(e)||false,handlePaste:(v,e)=>paste?.(e)||false},
  onUpdate:({editor})=>change?.(editor,true),onSelectionUpdate:({editor})=>change?.(editor,false)
})
import {getSchema} from '@tiptap/core'
const schema=getSchema([StarterKit,ink,layout,TableKit,reference,illustration])
window.checkDocument=doc=>schema.nodeFromJSON(doc).check()
