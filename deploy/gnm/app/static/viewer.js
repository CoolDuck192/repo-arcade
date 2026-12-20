import * as THREE from "./three.module.js"

const get = id => document.getElementById(id)
const box = get("scene")
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(35,1,.01,100)
let renderer
try {
  renderer = new THREE.WebGLRenderer({antialias:true,alpha:true})
} catch (e) {
  get("status").textContent="Enable WebGL 2 in your browser to use the 3D viewer."
  throw e
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
box.append(renderer.domElement)
const surface = new THREE.MeshStandardMaterial({color:0xbab7ed,side:THREE.DoubleSide,roughness:.8})
const head = new THREE.Mesh(new THREE.BufferGeometry(),surface)
const key = new THREE.DirectionalLight(0xfff1ed,2.4)
key.position.set(2,4,5)
const rim = new THREE.DirectionalLight(0x71f6c5,2.7)
rim.position.set(-3,2,-1)
scene.add(head,key,rim,new THREE.HemisphereLight(0xebe7ff,0x63569f,1.2))
camera.position.z=3.6
function draw(){renderer.render(scene,camera)}
new ResizeObserver(()=>{
  camera.aspect=box.clientWidth/box.clientHeight
  camera.updateProjectionMatrix()
  renderer.setSize(box.clientWidth,box.clientHeight,false)
  draw()
}).observe(box)
box.onpointerdown=e=>box.setPointerCapture(e.pointerId)
box.onpointermove=e=>{
  if(!box.hasPointerCapture(e.pointerId)) return
  head.rotation.y+=e.movementX/90
  head.rotation.x+=e.movementY/90
  draw()
}
box.addEventListener("wheel",e=>{
  e.preventDefault()
  camera.position.z=THREE.MathUtils.clamp(camera.position.z+e.deltaY*.002,1.5,7)
  draw()
},{passive:false})
get("wire").onchange=e=>{surface.wireframe=e.target.checked;draw()}

async function load(path,options){
  get("status").textContent="Running GNM…"
  get("predict").disabled=get("generate").disabled=true
  try{
    const r=await fetch(path,options)
    if(!r.ok) throw Error((await r.json().catch(()=>({}))).detail || "Model request failed. Try again.")
    const data=await r.arrayBuffer()
    const [count,faces]=new Uint32Array(data,0,2)
    const geo=new THREE.BufferGeometry()
    geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(data,8,count*3),3))
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(data,8+count*12,faces*3),1))
    geo.computeVertexNormals()
    geo.center()
    geo.computeBoundingSphere()
    geo.scale(...Array(3).fill(1/geo.boundingSphere.radius))
    head.geometry.dispose()
    head.geometry=geo
    head.rotation.set(0,0,0)
    draw()
    get("status").textContent=count.toLocaleString()+" vertices  /  "+faces.toLocaleString()+" triangles"
  }catch(error){ get("status").textContent=error.message }
  finally{get("predict").disabled=get("generate").disabled=false}
}

for(const name of await (await fetch("/expressions")).json()){
  get("emotion").add(new Option(name.toLowerCase().replaceAll("_"," "),name))
}
get("generate").onclick=()=>load("/mesh?"+new URLSearchParams({
  expression:get("emotion").value, intensity:get("intensity").value/100, seed:Math.floor(Math.random()*65536)
}))
get("predict").onclick=()=>{
  const file=get("photo").files[0]
  if(!file || file.size>6000000){get("status").textContent="Choose a JPEG or PNG up to 6 MB first.";return}
  const body=new FormData()
  body.append("photo",file)
  load("/predict",{method:"POST",body})
}
load("/mesh")
