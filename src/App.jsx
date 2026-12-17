
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import {
  ShieldCheck, LogIn, LogOut, Users, QrCode,
  Camera, ClipboardList, Plus, Search, Pencil,
  Trash2, X, Save, LoaderCircle, ArrowLeft, Home
} from 'lucide-react'

export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [seccion, setSeccion] = useState('inicio')
  const [trabajadores, setTrabajadores] = useState([])
  const [busqueda, setBusqueda] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [editando, setEditando] = useState(null)
  const [foto, setFoto] = useState(null)
  const [formulario, setFormulario] = useState({
    nombre: '', rut: '', cargo: '', patente: '', activo: true
  })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setCargando(false)
    })

    const { data } = supabase.auth.onAuthStateChange(
      (_evento, nuevaSesion) => {
        setSession(nuevaSesion)
      }
    )

    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session?.user) cargarPerfil(session.user)
    else {
      setPerfil(null)
      setCargando(false)
    }
  }, [session])

  async function cargarPerfil(usuario) {
    const { data, error } = await supabase
      .from('perfiles')
      .select('nombre, rol')
      .eq('id', usuario.id)
      .single()

    if (error || data?.rol !== 'admin') {
      setError('Tu usuario no tiene permisos de administrador.')
      await supabase.auth.signOut()
      return
    }

    setPerfil(data)
    setCargando(false)
  }

  async function iniciarSesion(e) {
    e.preventDefault()
    setError('')
    setCargando(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: correo,
      password
    })

    if (error) {
      setError('No se pudo iniciar sesión. Revisa tu correo y contraseña.')
      setCargando(false)
    }
  }

  async function cerrarSesion() {
    await supabase.auth.signOut()
    setPerfil(null)
    setSession(null)
    setSeccion('inicio')
  }

  async function cargarTrabajadores() {
    const { data, error } = await supabase
      .from('trabajadores')
      .select('*')
      .order('nombre', { ascending: true })

    if (error) {
      setError('No se pudieron cargar los trabajadores: ' + error.message)
      return
    }

    setTrabajadores(data || [])
  }

  useEffect(() => {
    if (perfil && seccion === 'trabajadores') cargarTrabajadores()
  }, [perfil, seccion])

  function nuevoTrabajador() {
    setFormulario({
      nombre: '', rut: '', cargo: '', patente: '', activo: true
    })
    setFoto(null)
    setEditando(null)
  }

  function editarTrabajador(t) {
    setFormulario({
      nombre: t.nombre || '',
      rut: t.rut || '',
      cargo: t.cargo || '',
      patente: t.patente || '',
      activo: t.activo
    })
    setFoto(null)
    setEditando(t.id)
  }

  async function guardarTrabajador(e) {
    e.preventDefault()
    setGuardando(true)
    setError('')

    try {
      let fotografia = null

      if (editando) {
        const anterior = trabajadores.find(t => t.id === editando)
        fotografia = anterior?.fotografia || null
      }

      if (foto) {
        const extension = foto.name.split('.').pop()
        const ruta = `${crypto.randomUUID()}.${extension}`

        const { error: errorFoto } = await supabase.storage
          .from('fotos-trabajadores')
          .upload(ruta, foto, { upsert: true })

        if (errorFoto) throw errorFoto

        const { data } = supabase.storage
          .from('fotos-trabajadores')
          .getPublicUrl(ruta)

        fotografia = data.publicUrl
      }

      const registro = {
        nombre: formulario.nombre.trim(),
        rut: formulario.rut.trim(),
        cargo: formulario.cargo.trim(),
        patente: formulario.patente.trim(),
        activo: formulario.activo,
        fotografia
      }

      let resultado

      if (editando) {
        resultado = await supabase
          .from('trabajadores')
          .update(registro)
          .eq('id', editando)
      } else {
        resultado = await supabase
          .from('trabajadores')
          .insert(registro)
      }

      if (resultado.error) throw resultado.error

      await supabase.from('auditoria').insert({
        usuario_id: session.user.id,
        accion: editando ? 'TRABAJADOR_EDITADO' : 'TRABAJADOR_CREADO',
        detalle: { nombre: registro.nombre, rut: registro.rut }
      })

      setEditando(null)
      setFoto(null)
      await cargarTrabajadores()
      alert(editando ? 'Trabajador actualizado.' : 'Trabajador registrado.')
    } catch (err) {
      setError(err.message || 'Ocurrió un error al guardar.')
    } finally {
      setGuardando(false)
    }
  }

  async function eliminarTrabajador(t) {
    if (!confirm(`¿Eliminar a ${t.nombre}? Esta acción no se puede deshacer.`)) return

    const { error } = await supabase
      .from('trabajadores')
      .delete()
      .eq('id', t.id)

    if (error) {
      setError('No se pudo eliminar: ' + error.message)
      return
    }

    await supabase.from('auditoria').insert({
      usuario_id: session.user.id,
      accion: 'TRABAJADOR_ELIMINADO',
      detalle: { nombre: t.nombre }
    })

    await cargarTrabajadores()
  }

  const filtrados = trabajadores.filter(t =>
    `${t.nombre} ${t.rut} ${t.cargo} ${t.patente}`
      .toLowerCase()
      .includes(busqueda.toLowerCase())
  )

  if (cargando) {
    return <div className="pantalla-carga">
      <LoaderCircle className="girando" size={35} />
      <p>Conectando con RUTAS DE CHILE...</p>
    </div>
  }

  if (!session || !perfil) {
    return (
      <div className="login-fondo">
        <form className="login-caja" onSubmit={iniciarSesion}>
          <ShieldCheck size={55} color="#2160a5" />
          <h1>RUTAS DE CHILE</h1>
          <p>Plataforma de administración de trabajadores y credenciales QR</p>

          <label>Correo electrónico</label>
          <input type="email" value={correo}
            onChange={e => setCorreo(e.target.value)} required />

          <label>Contraseña</label>
          <input type="password" value={password}
            onChange={e => setPassword(e.target.value)} required />

          {error && <div className="mensaje-error">{error}</div>}

          <button className="boton-principal" disabled={cargando}>
            <LogIn size={19} /> Iniciar sesión
          </button>
          <small>Acceso exclusivo para administradores</small>
        </form>
      </div>
    )
  }

  return (
    <div className="aplicacion">
      <header className="barra-superior">
        <div className="marca">
          <ShieldCheck size={38} />
          <div>
            <strong>RUTAS DE CHILE</strong>
            <span>Panel administrativo</span>
          </div>
        </div>
        <button className="boton-salir" onClick={cerrarSesion}>
          <LogOut size={20} /> Salir
        </button>
      </header>

      <nav className="menu-principal">
        <button onClick={() => setSeccion('inicio')}>
          <Home size={19} /> Inicio
        </button>
        <button onClick={() => { setSeccion('trabajadores'); setError('') }}>
          <Users size={19} /> Trabajadores
        </button>
        <button onClick={() => setSeccion('credenciales')}>
          <QrCode size={19} /> Credenciales QR
        </button>
        <button onClick={() => setSeccion('fotografias')}>
          <Camera size={19} /> Fotografías
        </button>
        <button onClick={() => setSeccion('auditoria')}>
          <ClipboardList size={19} /> Auditoría
        </button>
      </nav>

      <main className="contenido">
        {seccion === 'inicio' && (
          <>
            <h1>Inicio</h1>
            <p>Bienvenido al sistema de administración.</p>
            <div className="estado-conectado">● Sistema conectado</div>
            <div className="tarjetas">
              <button onClick={() => setSeccion('trabajadores')}>
                <Users size={32} /><h2>Trabajadores</h2>
                <p>Administración de personal</p>
              </button>
              <button onClick={() => setSeccion('credenciales')}>
                <QrCode size={32} /><h2>Credenciales QR</h2>
                <p>Identificación digital</p>
              </button>
              <button onClick={() => setSeccion('fotografias')}>
                <Camera size={32} /><h2>Fotografías</h2>
                <p>Imágenes de trabajadores</p>
              </button>
              <button onClick={() => setSeccion('auditoria')}>
                <ClipboardList size={32} /><h2>Auditoría</h2>
                <p>Registro de actividades</p>
              </button>
            </div>
          </>
        )}

        {seccion === 'trabajadores' && (
          <>
            <button className="volver" onClick={() => setSeccion('inicio')}>
              <ArrowLeft size={18} /> Volver al inicio
            </button>
            <div className="encabezado-seccion">
              <div>
                <h1>Trabajadores</h1>
                <p>Registro y administración del personal.</p>
              </div>
              <button className="boton-principal"
                onClick={nuevoTrabajador}>
                <Plus size={19} /> Nuevo trabajador
              </button>
            </div>

            {error && <div className="mensaje-error">{error}</div>}

            <div className="buscador">
              <Search size={20} />
              <input placeholder="Buscar por nombre, RUT, cargo o patente..."
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)} />
            </div>

            {editando !== null || formulario.nombre === '' && foto !== null ? null : null}

            {editando !== null || foto !== null || formulario.nombre !== '' ? (
              <form className="formulario-trabajador" onSubmit={guardarTrabajador}>
                <div className="encabezado-formulario">
                  <h2>{editando ? 'Editar trabajador' : 'Nuevo trabajador'}</h2>
                  <button type="button" onClick={() => {
                    setEditando(null); setFoto(null); nuevoTrabajador()
                  }}><X /></button>
                </div>

                <label>Nombre completo *</label>
                <input required value={formulario.nombre}
                  onChange={e => setFormulario({...formulario, nombre:e.target.value})} />

                <label>RUT *</label>
                <input required value={formulario.rut}
                  placeholder="12.345.678-9"
                  onChange={e => setFormulario({...formulario, rut:e.target.value})} />

                <label>Cargo *</label>
                <input required value={formulario.cargo}
                  onChange={e => setFormulario({...formulario, cargo:e.target.value})} />

                <label>Patente del vehículo</label>
                <input value={formulario.patente}
                  onChange={e => setFormulario({...formulario, patente:e.target.value})} />

                <label>Fotografía del trabajador</label>
                <input type="file" accept="image/*"
                  onChange={e => setFoto(e.target.files?.[0] || null)} />

                <label className="opcion-activo">
                  <input type="checkbox" checked={formulario.activo}
                    onChange={e => setFormulario({...formulario, activo:e.target.checked})} />
                  Trabajador activo
                </label>

                <button className="boton-principal" disabled={guardando}>
                  {guardando ? <LoaderCircle className="girando" /> : <Save size={19} />}
                  {guardando ? 'Guardando...' : 'Guardar trabajador'}
                </button>
              </form>
            ) : (
              <div className="aviso-formulario">
                Selecciona «Nuevo trabajador» para registrar una persona.
              </div>
            )}

            <h2 className="titulo-listado">
              Personal registrado ({filtrados.length})
            </h2>

            {filtrados.length === 0 ? (
              <div className="aviso-formulario">No hay trabajadores registrados.</div>
            ) : (
              <div className="lista-trabajadores">
                {filtrados.map(t => (
                  <article className="trabajador" key={t.id}>
                    {t.fotografia
                      ? <img src={t.fotografia} alt={t.nombre} />
                      : <div className="foto-vacia"><Users size={28} /></div>}
                    <div className="datos-trabajador">
                      <strong>{t.nombre}</strong>
                      <span>RUT: {t.rut}</span>
                      <span>Cargo: {t.cargo}</span>
                      <span>Patente: {t.patente || 'No registrada'}</span>
                      <span className={t.activo ? 'estado-activo' : 'estado-inactivo'}>
                        {t.activo ? 'ACTIVO' : 'INACTIVO'}
                      </span>
                    </div>
                    <div className="acciones">
                      <button onClick={() => editarTrabajador(t)} aria-label="Editar">
                        <Pencil size={19} />
                      </button>
                      <button onClick={() => eliminarTrabajador(t)} aria-label="Eliminar">
                        <Trash2 size={19} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {seccion !== 'inicio' && seccion !== 'trabajadores' && (
          <div className="aviso-formulario">
            <button className="volver" onClick={() => setSeccion('inicio')}>
              <ArrowLeft size={18} /> Volver
            </button>
            <h2>{seccion === 'credenciales' ? 'Credenciales QR' :
              seccion === 'fotografias' ? 'Fotografías' : 'Auditoría'}</h2>
            <p>Este módulo será implementado en la siguiente etapa.</p>
          </div>
        )}
      </main>

      <footer>RUTAS DE CHILE · Plataforma de administración</footer>
    </div>
  )
}
