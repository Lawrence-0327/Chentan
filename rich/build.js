import {Editor,Node} from '@tiptap/core'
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
const illustration=Node.create({
  name:'illustration',group:'block',atom:true,draggable:true,
  addAttributes(){return {id:{default:''}}},
  renderHTML({node}){return ['img',{'data-image':node.attrs.id,src:this.options.image(node.attrs.id),alt:'插图'}]}
})
window.createWriter=({element,content,lookup,image,editable,change,paste,keys})=>new Editor({
  element,content,editable,enableContentCheck:true,
  extensions:[StarterKit.configure({heading:{levels:[1,2,3]},link:{
    autolink:false,openOnClick:false,linkOnPaste:false,isAllowedUri:url=>/^https?:\/\//i.test(url),
    HTMLAttributes:{target:'_blank',rel:'noopener noreferrer'}
  }}),TableKit,reference.configure({lookup}),illustration.configure({image})],
  editorProps:{handleKeyDown:(v,e)=>keys?.(e)||false,handlePaste:(v,e)=>paste?.(e)||false},
  onUpdate:({editor})=>change?.(editor,true),onSelectionUpdate:({editor})=>change?.(editor,false)
})
import {getSchema} from '@tiptap/core'
const schema=getSchema([StarterKit,TableKit,reference,illustration])
window.checkDocument=doc=>schema.nodeFromJSON(doc).check()
