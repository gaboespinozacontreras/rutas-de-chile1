
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import {
  ShieldCheck,
  LogIn,
  LogOut,
  Users,
  QrCode,
  Camera,
  ClipboardList,
  LoaderCircle,
  Menu,
  X
} from 'lucide-react'

export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [seccion, setSeccion] = useState('Inicio')
  const [menuAbierto, setMenuAbierto] = useState(false)

  async function comprobarUsuario(usuario) {
    if (!usuario) {
      setSession(null)
      setPerfil(null)
      setCargando(false)
      return
    }

    setSession(usuario)

    const { data, error } = await supabase
      .from('perfiles')
      .select('nombre, rol')
      .eq('id', usuario.id)
      .single()

    if (error || !data || data.rol !== 'admin') {
      setPerfil(null)
      setError('Este usuario no tiene permisos de administrador.')
      await supabase.auth.signOut()
      setSession(null)
      setCargando(false)
      return
    }

    setPerfil(data)
    setError('')
    setCargando(false)
  }

  useEffect(() => {
    let activo = true

    supabase.auth.getSession().then(({ data }) => {
      if (activo) comprobarUsuario(data.session?.user)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, nuevaSesion) => {
        if (activo) {
          setTimeout(() => {
            if (activo) comprobarUsuario(nuevaSesion?.user)
          }, 0)
        }
      }
    )

    return () => {
      activo = false
      listener.subscription.unsubscribe()
    }
  }, [])

  async function iniciarSesion(e) {
    e.preventDefault()
    setCargando(true)
    setError('')

    const { data, error } = await supabase.auth.signInWithPassword({
      email: correo.trim(),
      password
    })

    if (error) {
      setError('No se pudo iniciar sesión. Revisa tu correo y contraseña.')
      setCargando(false)
      return
    }

    await comprobarUsuario(data.user)
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
    setSession(null)
    setPerfil(null)
    setSeccion('Inicio')
  }

  const opciones = [
    { nombre: 'Inicio', icono: ShieldCheck },
    { nombre: 'Trabajadores', icono: Users },
    { nombre: 'Credenciales QR', icono: QrCode },
    { nombre: 'Fotografías', icono: Camera },
    { nombre: 'Auditoría', icono: ClipboardList }
  ]

  if (cargando) {
    return (
      <div className="loading-screen">
        <LoaderCircle className="spinner" size={38} />
        <p>Conectando con Rutas de Chile...</p>
      </div>
    )
  }

  if (!session || !perfil) {
    return (
      <main className="login-page">
        <form className="login-card" onSubmit={iniciarSesion}>
          <div className="login-logo">
            <ShieldCheck size={42} />
          </div>

          <h1>RUTAS DE CHILE</h1>
          <p className="subtitle">
            Plataforma de administración de trabajadores y credenciales QR
          </p>

          <label htmlFor="correo">Correo electrónico</label>
          <input
            id="correo"
            type="email"
            placeholder="admin@ejemplo.cl"
            value={correo}
            onChange={e => setCorreo(e.target.value)}
            required
          />

          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            placeholder="Ingresa tu contraseña"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          {error && <div className="error-message">{error}</div>}

          <button className="login-button" type="submit" disabled={cargando}>
            <LogIn size={19} />
            Iniciar sesión
          </button>

          <p className="security-note">
            <ShieldCheck size={15} />
            Acceso exclusivo para administradores
          </p>
        </form>
      </main>
    )
  }

  return (
    <div className="dashboard">
      <header className="topbar">
        <div className="brand">
          <ShieldCheck size={30} />
          <div>
            <strong>RUTAS DE CHILE</strong>
            <small>Panel administrativo</small>
          </div>
        </div>

        <button
          className="menu-button"
          onClick={() => setMenuAbierto(!menuAbierto)}
          aria-label="Abrir menú"
        >
          {menuAbierto ? <X /> : <Menu />}
        </button>
      </header>

      <div className="dashboard-layout">
        <aside className={`sidebar ${menuAbierto ? 'open' : ''}`}>
          <div className="admin-info">
            <ShieldCheck size={25} />
            <div>
              <strong>{perfil.nombre || 'Administrador'}</strong>
              <small>Administrador</small>
            </div>
          </div>

          <nav>
            {opciones.map(opcion => {
              const Icono = opcion.icono

              return (
                <button
                  key={opcion.nombre}
                  className={seccion === opcion.nombre ? 'active' : ''}
                  onClick={() => {
                    setSeccion(opcion.nombre)
                    setMenuAbierto(false)
                  }}
                >
                  <Icono size={20} />
                  {opcion.nombre}
                </button>
              )
            })}
          </nav>

          <button className="logout-button" onClick={cerrarSesion}>
            <LogOut size={19} />
            Cerrar sesión
          </button>
        </aside>

        <main className="main-content">
          <div className="welcome">
            <div>
              <h1>{seccion}</h1>
              <p>Bienvenido al sistema de administración.</p>
            </div>
            <span className="status">
              <span className="status-dot"></span>
              Sistema conectado
            </span>
          </div>

          {seccion === 'Inicio' && (
            <>
              <div className="stats-grid">
                <div className="stat-card">
                  <Users size={28} />
                  <h3>Trabajadores</h3>
                  <p>Administración de personal</p>
                </div>

                <div className="stat-card">
                  <QrCode size={28} />
                  <h3>Credenciales QR</h3>
                  <p>Identificación digital</p>
                </div>

                <div className="stat-card">
                  <Camera size={28} />
                  <h3>Fotografías</h3>
                  <p>Imágenes de trabajadores</p>
                </div>

                <div className="stat-card">
                  <ClipboardList size={28} />
                  <h3>Auditoría</h3>
                  <p>Registro de actividades</p>
                </div>
              </div>

              <section className="welcome-panel">
                <ShieldCheck size={38} />
                <h2>Panel centralizado</h2>
                <p>
                  Desde aquí podrás administrar trabajadores,
                  fotografías y credenciales QR de Rutas de Chile.
                </p>
              </section>
            </>
          )}

          {seccion !== 'Inicio' && (
            <section className="welcome-panel">
              <h2>{seccion}</h2>
              <p>
                Esta sección está preparada para incorporar sus
                funciones en la siguiente etapa de desarrollo.
              </p>
            </section>
          )}

          <footer>
            RUTAS DE CHILE · Plataforma de administración
          </footer>
        </main>
      </div>
    </div>
  )
}
