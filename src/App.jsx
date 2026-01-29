import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Environment, useGLTF } from '@react-three/drei'
import { VATModel } from './VATModel'

function Scene() {
  const { nodes } = useGLTF('/Character.001.glb')

  // Find the first mesh node to use for VAT
  const meshNode = useMemo(() => {
    return Object.values(nodes).find(node => node.isMesh)
  }, [nodes])

  if (!meshNode) return null

  return (
    <VATModel
      geometry={meshNode.geometry}
      positionMapUrl="/Character.001_vat.exr"
      normalMapUrl="/Character.001_vnrm.exr"
      totalFrames={211}
      fps={30}
      remapMin={[-0.1, -0.1, -0.1]}
      remapMax={[0.1, 0.1, 0.1]}
      scale={20}
    />
  )
}

function App() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#111' }}>
      <Canvas camera={{ position: [0, 2, 5], fov: 50 }}>
        <Suspense fallback={null}>
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 5]} intensity={1} />
          <Environment preset="city" />

          <Scene />

          <gridHelper args={[10, 10]} />
          <OrbitControls />
        </Suspense>
      </Canvas>
      <div style={{ position: 'absolute', top: 20, left: 20, color: 'white', fontFamily: 'sans-serif' }}>
        <h1>VAT Player</h1>
        <p>Loading Character.001</p>
      </div>
    </div>
  )
}

export default App
