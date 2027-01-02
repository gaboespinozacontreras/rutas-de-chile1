
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import html2canvas from 'html2canvas'
import { jsPDF } from 'jspdf'
import {
  ShieldCheck,
  LogIn,
  LogOut,
  Users,
  QrCode,
  Camera,
  ClipboardList,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  LoaderCircle,
  ArrowLeft,
  Home
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
export default function App() {
  const [session, setSession] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [correo, setCorreo] = useState('')
  const [password, setPassword] = useState('')
  const [seccion, setSeccion] = useState('inicio')

  const [trabajadores, setTrabajadores] = useState([])
  const [credenciales, setCredenciales] = useState([])
  const [auditoria, setAuditoria] = useState([])
  const [filtroAuditoria, setFiltroAuditoria] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [mostrarFormulario, setMostrarFormulario] = useState(false)
  const [editando, setEditando] = useState(null)
  const [foto, setFoto] = useState(null)
  const [guardando, setGuardando] = useState(false)
const [resultadoVerificacion, setResultadoVerificacion] = useState(null)
const [consultandoVerificacion, setConsultandoVerificacion] = useState(false)
  const [formulario, setFormulario] = useState({
    nombre: '',
    rut: '',
    cargo: '',
    patente: ''
  })

  // Comprobar sesión
  useEffect(() => {
    let activo = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (!activo) return

      if (error) setError(error.message)
      setSession(data?.session || null)
      setCargando(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_evento, nuevaSesion) => {
        setSession(nuevaSesion)
        setCargando(false)
      }
    )

    return () => {
      activo = false
      listener.subscription.unsubscribe()
    }
  }, [])

  // Comprobar perfil administrador
  useEffect(() => {
    let activo = true

    async function comprobarPerfil() {
      if (!session?.user) {
        setPerfil(null)
        return
      }

      const { data, error } = await supabase
        .from('perfiles')
        .select('nombre, rol')
        .eq('id', session.user.id)
        .single()

      if (!activo) return

      if (error || data?.rol !== 'admin') {
        setError('Tu usuario no tiene permisos de administrador.')
        await supabase.auth.signOut()
        setPerfil(null)
        return
      }

      setPerfil(data)
      setError('')
    }

    comprobarPerfil()

    return () => {
      activo = false
    }
  }, [session])

  // Iniciar sesión
  async function iniciarSesion(e) {
    e.preventDefault()
    setCargando(true)
    setError('')

    const { error } = await supabase.auth.signInWithPassword({
      email: correo.trim(),
      password
    })

    if (error) {
      setError('No se pudo iniciar sesión. Revisa tu correo y contraseña.')
      setCargando(false)
    }
  }
// Verificar credencial mediante QR
async function verificarCredencial(token) {
  setConsultandoVerificacion(true)
  setResultadoVerificacion(null)

  try {
    const { data, error } = await supabase.rpc(
      'verificar_credencial_con_foto',
      { p_token: token }
    )

    if (error) throw error

    setResultadoVerificacion(data)
    await registrarAuditoria(
  'CREDENCIAL_VERIFICADA',
  {
    estado: data.estado,
    mensaje: data.mensaje
  }
)
  } catch (error) {
    setResultadoVerificacion({
      estado: 'ERROR',
      mensaje: error.message
    })
  } finally {
    setConsultandoVerificacion(false)
  }
}  // Leer automáticamente el token del QR
  useEffect(() => {
    const parametros = new URLSearchParams(window.location.search)
    const token = parametros.get('token')

    if (token) {
      verificarCredencial(token)
    }
  }, [])
  // Cerrar sesión
  async function cerrarSesion() {
    await supabase.auth.signOut()
    setPerfil(null)
    setSession(null)
    setSeccion('inicio')
  }

  // Cargar trabajadores
  async function cargarTrabajadores() {
    setError('')

    const { data, error } = await supabase
      .from('trabajadores')
      .select('*')
      .order('nombre', { ascending: true })

    if (error) {
      setError('Error al cargar trabajadores: ' + error.message)
      return
    }

    setTrabajadores(data || [])
  }
    // Cargar auditoría
  async function cargarAuditoria() {
    const { data, error } = await supabase
      .from('auditoria')
      .select('*')
      .order('creado_en', { ascending: false })

    if (error) {
      setError('Error al cargar auditoría: ' + error.message)
      return
    }

    setAuditoria(data || [])
  }
// Cargar credenciales guardadas
async function cargarCredenciales() {
  const { data, error } = await supabase
    .from('credenciales')
    .select(`
      *,
      trabajadores (
        nombre,
        rut,
        cargo,
        patente
      )
    `)
    .order('creada_en', { ascending: false })

  if (error) {
    setError('Error al cargar credenciales: ' + error.message)
    return
  }

  setCredenciales(data || [])
}
  useEffect(() => {
  if (
    perfil &&
    (
      seccion === 'inicio' ||
      seccion === 'trabajadores' ||
      seccion === 'fotografias' ||
      seccion === 'credenciales'
    )
  ) {
    cargarTrabajadores()
  }

  if (
    perfil &&
    (
      seccion === 'inicio' ||
      seccion === 'credenciales'
    )
  ) {
    cargarCredenciales()
  }

  if (perfil && seccion === 'auditoria') {
    cargarAuditoria()
  }
}, [perfil, seccion])

  // Abrir formulario nuevo
  function nuevoTrabajador() {
    setFormulario({
      nombre: '',
      rut: '',
      cargo: '',
      patente: ''
    })

    setFoto(null)
    setEditando(null)
    setError('')
    setMostrarFormulario(true)
  }
// Registrar acciones en auditoría
async function registrarAuditoria(accion, detalle = {}) {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase
      .from('auditoria')
      .insert({
        usuario_id: user?.id || null,
        accion,
        detalle
      });

    if (error) throw error;

  } catch (error) {
    console.error('Error en auditoría:', error);
  }
}
 // Eliminar fotografía de trabajador
async function eliminarFotografia(trabajador) {
  const confirmar = window.confirm(
    `¿Eliminar la fotografía de ${trabajador.nombre}?`
  )

  if (!confirmar) return

  const { error } = await supabase
    .from('trabajadores')
    .update({ fotografia: null })
    .eq('id', trabajador.id)

  if (error) {
    alert('No se pudo eliminar la fotografía: ' + error.message)
    return
  }

  setTrabajadores(prev =>
    prev.map(t =>
      t.id === trabajador.id
        ? { ...t, fotografia: null }
        : t
    )
  )

  // Eliminar también el archivo del almacenamiento
  const marcador = '/fotos-trabajadores/'
  const ruta = trabajador.fotografia?.split(marcador)[1]

  if (ruta) {
    const { error: errorStorage } = await supabase.storage
      .from('fotos-trabajadores')
      .remove([decodeURIComponent(ruta)])

    if (errorStorage) {
      alert('La foto se quitó del trabajador, pero no se pudo borrar el archivo almacenado.')
      return
    }
  }

  alert('Fotografía eliminada correctamente')
}
  // Abrir formulario edición
  function editarTrabajador(trabajador) {
    setFormulario({
      nombre: trabajador.nombre || '',
      rut: trabajador.rut || '',
      cargo: trabajador.cargo || '',
      patente: trabajador.patente || ''
    })

    setFoto(null)
    setEditando(trabajador.id)
    setError('')
    setMostrarFormulario(true)
  }

  // Cerrar formulario
  function cerrarFormulario() {
    setMostrarFormulario(false)
    setEditando(null)
    setFoto(null)
    setFormulario({
      nombre: '',
      rut: '',
      cargo: '',
      patente: ''
    })
  }

  // Guardar trabajador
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

      // Subir fotografía
      if (foto) {
        const extension = foto.name.split('.').pop().toLowerCase()
        const ruta = `${crypto.randomUUID()}.${extension}`

        const { error: errorFoto } = await supabase.storage
          .from('fotos-trabajadores')
          .upload(ruta, foto, {
            upsert: true,
            contentType: foto.type
          })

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
await registrarAuditoria(
  editando ? 'TRABAJADOR_ACTUALIZADO' : 'TRABAJADOR_REGISTRADO',
  {
    trabajador_id: editando || null,
    nombre: registro.nombre,
    rut: registro.rut,
    cargo: registro.cargo,
    patente: registro.patente
  }
)
      await cargarTrabajadores()
      cerrarFormulario()

      alert(
        editando
          ? 'Trabajador actualizado correctamente.'
          : 'Trabajador registrado correctamente.'
      )

    } catch (err) {
      setError(err.message || 'No se pudo guardar el trabajador.')
    } finally {
      setGuardando(false)
    }
  }

  // Eliminar trabajador
  async function eliminarTrabajador(trabajador) {
    const confirmar = window.confirm(
      `¿Estás seguro de eliminar a ${trabajador.nombre}?`
    )

    if (!confirmar) return

    setError('')

    const { error } = await supabase
      .from('trabajadores')
      .delete()
      .eq('id', trabajador.id)

    if (error) {
      setError('No se pudo eliminar: ' + error.message)
      return
    }
await registrarAuditoria(
  'TRABAJADOR_ELIMINADO',
  {
    trabajador_id: trabajador.id,
    nombre: trabajador.nombre,
    rut: trabajador.rut,
    cargo: trabajador.cargo,
    patente: trabajador.patente
  }
)
    await cargarTrabajadores()
    alert('Trabajador eliminado correctamente.')
  }

  // Buscar trabajadores
  const filtrados = trabajadores.filter(t =>
    `${t.nombre || ''} ${t.rut || ''} ${t.cargo || ''} ${t.patente || ''}`
      .toLowerCase()
      .includes(busqueda.toLowerCase())
  )

  if (cargando) {
    return (
      <div className="pantalla-carga">
        <LoaderCircle className="girando" size={35} />
        <p>Conectando con RUTAS DE CHILE...</p>
      </div>
    )
  }
// Verificación pública de credencial QR
if (new URLSearchParams(window.location.search).has('token')) {
  const verificacion = Array.isArray(resultadoVerificacion)
    ? resultadoVerificacion[0]
    : resultadoVerificacion

  return (
    <div className="verificacion-fondo">
      <div className="verificacion-caja">
        <ShieldCheck size={55} color="#2160a8" />
        <h1>RUTAS DE CHILE</h1>
        <h2>Verificación de credencial</h2>

        {consultandoVerificacion ? (
          <p>Verificando credencial...</p>
        ) : verificacion ? (
          <>
            <h2 className={`estado-${verificacion.estado}`}>
              {verificacion.estado === 'valida'
                ? 'CREDENCIAL VÁLIDA'
                : 'CREDENCIAL NO VÁLIDA'}
            </h2>

          

            {verificacion.nombre && (
              <p>Trabajador: {verificacion.nombre}</p>
            )}

{verificacion.fotografia && (
  <img
    src={verificacion.fotografia}
    alt="Fotografía del trabajador"
    style={{
      width: '130px',
      height: '150px',
      objectFit: 'cover',
      borderRadius: '12px',
      border: '3px solid #2160a8',
      margin: '15px auto',
      display: 'block'
    }}
  />
)}

            {verificacion.cargo && (
              <p>Cargo: {verificacion.cargo?.toUpperCase()}</p>
            )}

            {verificacion.patente && (
              <p>Patente: {verificacion.patente?.toUpperCase()}</p>
            )}

            {verificacion.vigencia && (
              <p>Vigencia: {verificacion.vigencia}</p>
            )}
          </>
        ) : (
          <p>Consultando credencial...</p>
        )}
      </div>
    </div>
  )
}
  // Pantalla de acceso
  if (!session || !perfil) {
    return (
      <div className="login-fondo">
        <form className="login-caja" onSubmit={iniciarSesion}>
          <ShieldCheck size={55} color="#2160a5" />

          <h1>RUTAS DE CHILE</h1>

          <p>
            Plataforma de administración de trabajadores
            y credenciales QR
          </p>

          <label>Correo electrónico</label>
          <input
            type="email"
            value={correo}
            onChange={e => setCorreo(e.target.value)}
            required
          />

          <label>Contraseña</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          {error && (
            <div className="mensaje-error">{error}</div>
          )}

          <button className="boton-principal" disabled={cargando}>
            <LogIn size={19} />
            Iniciar sesión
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
          <LogOut size={20} />
          Salir
        </button>
      </header>

    

      <main className="contenido">

        {seccion === 'inicio' && (
          <>
            <h1>Inicio</h1>
            <p>Bienvenido al sistema de administración.</p>

            <div className="estado-conectado">
              ● Sistema conectado
            </div>
            <h2 className="titulo-accesos">Accesos rápidos</h2>
<div className="tarjetas accesos-rapidos">
              <button onClick={() => setSeccion('trabajadores')}>
                <Users size={32} />
                <h2>Trabajadores</h2>
                <p>Administración de personal</p>
              </button>

              <button onClick={() => setSeccion('credenciales')}>
                <QrCode size={32} />
                <h2>Credenciales QR</h2>
                <p>Identificación digital</p>
              </button>

              <button onClick={() => setSeccion('fotografias')}>
                <Camera size={32} />
                <h2>Fotografías</h2>
                <p>Imágenes de trabajadores</p>
              </button>

              <button onClick={() => setSeccion('auditoria')}>
                <ClipboardList size={32} />
                <h2>Auditoría</h2>
                <p>Registro de actividades</p>
              </button>
            </div>
<h2>Resumen general</h2>

<div style={{
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
  gap: '14px',
  margin: '18px 0 25px'
}}>
  <div className="tarjeta-estadistica">
    <Users size={28} />
    <h3>Trabajadores</h3>
    <strong>{trabajadores.length}</strong>
    <p>Registrados</p>
  </div>

  <div className="tarjeta-estadistica">
    <QrCode size={28} />
    <h3>Credenciales</h3>
    <strong>{credenciales.length}</strong>
    <p>Generadas</p>
  </div>

  <div className="tarjeta-estadistica">
    <ShieldCheck size={28} />
    <h3>Activas</h3>
    <strong>{credenciales.filter(c => !c.revocada).length}</strong>
    <p>Credenciales vigentes en el sistema</p>
  </div>

  <div className="tarjeta-estadistica">
    <X size={28} />
    <h3>Revocadas</h3>
    <strong>{credenciales.filter(c => c.revocada).length}</strong>
    <p>Credenciales revocadas</p>
  </div>
</div>
            
          </>
        )}

        {seccion === 'trabajadores' && (
          <>
            <button
              className="volver"
              onClick={() => {
                cerrarFormulario()
                setSeccion('inicio')
              }}
            >
              <ArrowLeft size={18} /> Volver al inicio
            </button>

            <div className="encabezado-seccion">
              <div>
                <h1>Trabajadores</h1>
                <p>Registro y administración del personal.</p>
              </div>

              <button
                className="boton-principal"
                onClick={nuevoTrabajador}
              >
                <Plus size={19} /> Nuevo trabajador
              </button>
            </div>

            {error && (
              <div className="mensaje-error">{error}</div>
            )}

            <div className="buscador">
              <Search size={20} />
              <input
                placeholder="Buscar por nombre, RUT, cargo o patente..."
                value={busqueda}
                onChange={e => setBusqueda(e.target.value)}
              />
            </div>

            {mostrarFormulario && (
              <form
                className="formulario-trabajador"
                onSubmit={guardarTrabajador}
              >
                <div className="encabezado-formulario">
                  <h2>
                    {editando ? 'Editar trabajador' : 'Nuevo trabajador'}
                  </h2>

                  <button
                    type="button"
                    onClick={cerrarFormulario}
                    aria-label="Cerrar formulario"
                  >
                    <X />
                  </button>
                </div>

                <label>Nombre completo *</label>
                <input
                  required
                  value={formulario.nombre}
                  onChange={e =>
                    setFormulario({
                      ...formulario,
                      nombre: e.target.value
                    })
                  }
                />

                <label>RUT *</label>
                <input
                  required
                  placeholder="12.345.678-9"
                  value={formulario.rut}
                  onChange={e =>
                    setFormulario({
                      ...formulario,
                      rut: e.target.value
                    })
                  }
                />

                <label>Cargo *</label>
                <input
                  required
                  value={formulario.cargo}
                  onChange={e =>
                    setFormulario({
                      ...formulario,
                      cargo: e.target.value
                    })
                  }
                />

                <label>Patente del vehículo</label>
                <input
                  value={formulario.patente}
                  onChange={e =>
                    setFormulario({
                      ...formulario,
                      patente: e.target.value
                    })
                  }
                />

                <label>Fotografía del trabajador</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={e =>
                    setFoto(e.target.files?.[0] || null)
                  }
                />

                {foto && (
                  <p>Fotografía seleccionada: {foto.name}</p>
                )}

                <button
                  className="boton-principal"
                  disabled={guardando}
                >
                  {guardando
                    ? <LoaderCircle className="girando" />
                    : <Save size={19} />
                  }

                  {guardando ? 'Guardando...' : 'Guardar trabajador'}
                </button>
              </form>
            )}

            <h2 className="titulo-listado">
              Personal registrado ({filtrados.length})
            </h2>

            {filtrados.length === 0 ? (
              <div className="aviso-formulario">
                No hay trabajadores registrados.
              </div>
            ) : (
              <div className="lista-trabajadores">
                {filtrados.map(t => (
                  <article className="trabajador" key={t.id}>

                    {t.fotografia ? (
                      <img
                        src={t.fotografia}
                        alt={t.nombre}
                      />
                    ) : (
                      <div className="foto-vacia">
                        <Users size={28} />
                      </div>
                    )}

                    <div className="datos-trabajador">
                      <strong>{t.nombre}</strong>
                      <span>RUT: {t.rut}</span>
                      <span>Cargo: {t.cargo}</span>
                      <span>
                        Patente: {t.patente || 'No registrada'}
                      </span>
                    </div>

                    <div className="acciones">
                      <button
                        onClick={() => editarTrabajador(t)}
                        aria-label="Editar trabajador"
                      >
                        <Pencil size={19} />
                      </button>

                      <button
                        onClick={() => eliminarTrabajador(t)}
                        aria-label="Eliminar trabajador"
                      >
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

    <button
      className="volver"
      onClick={() => setSeccion('inicio')}
    >
      <ArrowLeft size={18} /> Volver
    </button>

    {seccion === 'credenciales' ? (
      <>
        <h2>Credenciales QR</h2>
        <p>Genera credenciales digitales individuales para cada trabajador.</p>

        <div className="lista-trabajadores">
          {trabajadores.map((trabajador) => {
            const credencial = credenciales.find(
  (c) =>
    c.trabajador_id === trabajador.id &&
    !c.revocada
)

            const enlace = credencial
  ? `https://rutas-de-chile1-992a.vercel.app/verificar?token=${credencial.token}`
  : '';

            return (
              <div className="trabajador" key={trabajador.id}>
                <div className="datos-trabajador">
                  <strong>{trabajador.nombre}</strong>
                  <p>RUT: {trabajador.rut}</p>
                  <p>Cargo: {trabajador.cargo}</p>
                  {trabajador.patente && (
                    <p>Patente: {trabajador.patente}</p>
                  )}
                </div>

                {credencial && (
                  <div style={{ margin: '15px 0', textAlign: 'center' }}>
                    <QRCodeSVG
  id={`qr-pvc-${trabajador.id}`}
  value={enlace}
  size={150}
/>
<button
  className="boton-principal"
  onClick={async () => {
    const qr = document.getElementById(`qr-pvc-${trabajador.id}`);
    const ventana = window.open('', '_blank', 'width=500,height=700');

    if (!ventana || !qr) {
      alert('No se pudo abrir la impresión. Permite las ventanas emergentes.');
      return;
    }

    ventana.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Credencial RUTAS DE CHILE</title>

<style>
  @page {
    size: 53.98mm 85.60mm;
    margin: 0;
  }

  * {
    box-sizing: border-box;
  }

  html, body {
    width: 53.98mm;
    height: 85.60mm;
    margin: 0;
    padding: 0;
    font-family: Arial, sans-serif;
  }

  .tarjeta {
    width: 53.98mm;
    height: 85.60mm;
    padding: 2mm;
    border-radius: 3mm;
    background: linear-gradient(
  to right,
  #ff001e 0%,
  #ed001b 25%,
  #a90018 48%,
  #001b75 52%,
  #0755cc 75%,
  #0755ff 100%
) !important;
    color: white !important;
    text-transform: uppercase;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    overflow: hidden;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .logo {
  width: 42mm;
  height: 14mm;
  object-fit: contain;
  display: block;
  margin: 0 auto 1mm;


  border-radius:2mm;
  flex: 0 0 auto;
}

  .foto {
  width: 21mm;
  height: 25mm;
  object-fit: cover;
  border: 1.5px solid white;
  border-radius: 2mm;
  flex: 0 0 auto;
}

  .nombre {
  max-width: 100%;
  font-size: 10px;
  font-weight: 900;
  line-height: 1.05;
  margin-top: 7mm;
  margin-bottom: 0;
  overflow-wrap: anywhere;
  text-align: center;
}

  .dato {
  font-size: 8px;
  font-weight: 900;
  line-height: 1.05;
  margin: 0.3mm 0;
  text-align: center;
}

  .qr {
  background: white;
  display: inline-block;
  padding: 0.7mm;
  margin-top: 3mm;
  flex: 0 0 auto;
}

  .qr svg {
  display: block;
  width: 19mm;
  height: 19mm;
}

  .pie {
    font-size: 6px;
    font-weight: 900;
    margin-top: 0.8mm;
  }

  @media print {
    html, body {
      width: 53.98mm;
      height: 85.60mm;
      margin: 0;
    }

    .tarjeta {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
  }
</style>


      </head>
      <body>
        <div class="tarjeta">
          <img
  src="https://rutas-de-chile1-992a.vercel.app/logo-rutas-chile.png"
  class="logo"
  alt="RUTAS DE CHILE"
/>
          <img id="foto" class="foto">
          <div id="nombre" class="nombre"></div>
          <div id="rut" class="dato"></div>
          <div id="cargo" class="dato"></div>
        
          <div id="qr" class="qr"></div>
          <div class="pie">PROVEEDOR DE TRANSPORTE</div>
        </div>
      </body>
      </html>
    `);

    ventana.document.close();

    const doc = ventana.document;
    doc.getElementById('nombre').innerHTML = 'JOSÉ GABRIEL<br>ESPINOZA CONTRERAS';
    doc.getElementById('rut').textContent = 'RUT: ' + (trabajador.rut || '');
    doc.getElementById('cargo').textContent = 'Cargo: ' + (trabajador.cargo || '');
  

    const foto = doc.getElementById('foto');
    if (trabajador.fotografia) {
      foto.src = trabajador.fotografia;
    } else {
      foto.style.display = 'none';
    }

    doc.getElementById('qr').innerHTML = qr.outerHTML;

    const tarjeta = doc.querySelector('.tarjeta');

const imagenes = Array.from(
  tarjeta.querySelectorAll('img')
);

await Promise.all(
  imagenes.map(img => new Promise(resolve => {
    if (img.complete) {
      resolve();
      return;
    }

    img.onload = resolve;
    img.onerror = resolve;
  }))
);

try {
  const canvas = await html2canvas(tarjeta, {
    scale: 4,
    useCORS: true,
    allowTaint: false,
    backgroundColor: null
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [53.98, 85.60],
    compress: true
  });

  pdf.addImage(
    canvas.toDataURL('image/png'),
    'PNG',
    0,
    0,
    53.98,
    85.60
  );

  const nombreArchivo =
    `credencial-${(trabajador.nombre || 'trabajador')
      .replace(/[^a-z0-9]+/gi, '-')
      .toLowerCase()}.pdf`;

  pdf.save(nombreArchivo);

  ventana.close();

} catch (error) {
  console.error('Error al generar PDF:', error);
  alert('No se pudo generar el PDF. Inténtalo nuevamente.');
}
  }}
>
  Imprimir credencial PVC
</button> 
                    <p>Credencial generada</p>
                    
{!credencial.revocada ? (
  <button
    className="boton-principal"
    onClick={async () => {
      if (!window.confirm('¿Revocar esta credencial?')) return;

      try {
        const { error } = await supabase
          .from('credenciales')
          .update({ revocada: true })
          .eq('id', credencial.id);

        if (error) throw error;
        setCredenciales(actuales =>
          actuales.map(c =>
            c.id === credencial.id
              ? { ...c, revocada: true }
              : c
          )
        );
await registrarAuditoria('CREDENCIAL_REVOCADA', {
  credencial_id: credencial.id,
  trabajador_id: trabajador.id,
  nombre: trabajador.nombre,
  rut: trabajador.rut
});
        alert('Credencial revocada correctamente');
      } catch (error) {
        alert('Error al revocar: ' + error.message);
      }
    }}
  >
    Revocar credencial
  </button>
) : (
  <p> CREDENCIAL REVOCADA </p>
)}

                  </div>
                )}

                
{!credencial && (
  <button
    className="boton-principal"
    onClick={async () => {
      try {
        const token = crypto.randomUUID();

        const { data, error } = await supabase
          .from('credenciales')
          .insert({
            trabajador_id: trabajador.id,
            token,
            revocada: false
          })
          .select()
          .single();

        if (error) throw error;

        setCredenciales((actuales) => [
          ...actuales,
          data
        ]);

        await registrarAuditoria('CREDENCIAL_CREADA', {
          credencial_id: data.id,
          trabajador_id: trabajador.id,
          nombre: trabajador.nombre,
          rut: trabajador.rut
        });

        alert('¡Credencial QR creada correctamente!');
      } catch (error) {
        alert('Error al crear la credencial: ' + error.message);
      }
    }}
  >
    <QrCode size={18} />
    Generar QR
  </button>
)}

              </div>
            );
          })}
        </div>
      </>
    ) : (
      <>
        <h2>
          {seccion === 'fotografias'
            ? 'Fotografías'
            : 'Auditoría'}
        </h2>

      
          
{seccion === 'fotografias' ? (
  <div style={{ marginTop: '20px' }}>
    <h3>Galería de fotografías</h3>
    <p>Fotografías de los trabajadores registrados.</p>

    {trabajadores.filter(t => t.fotografia).length === 0 ? (
      <p>No hay fotografías registradas todavía.</p>
    ) : (
      <div style={{
        display: 'grid',
gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))',
        gap: '16px'
      }}>
        {trabajadores.filter(t => t.fotografia).map(t => (
          <div key={t.id} style={{
  background: '#17212b',
  border: '1px solid #334155',
  borderRadius: '14px',
  padding: '16px',
  textAlign: 'center',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: '8px',
  boxShadow: '0 4px 12px rgba(0,0,0,0.12)'
}}>
            <img
  src={t.fotografia}
  alt={t.nombre}
  style={{
    width: '100%',
    height: '220px',
    objectFit: 'contain',
    objectPosition: 'center',
    background: '#ffffff',
    borderRadius: '8px'
  }}
/>
            <strong style={{
  color: '#ffffff',
  fontSize: '16px',
  fontWeight: '700',
  lineHeight: '1.4',
  overflowWrap: 'anywhere'
}}>
  {t.nombre}
</strong>

<p style={{
  color: '#cbd5e1',
  fontSize: '14px',
  margin: '2px 0',
  fontWeight: '500'
}}>
  {t.cargo}
</p>

<p style={{
  color: '#94a3b8',
  fontSize: '13px',
  margin: '2px 0'
}}>
  RUT: {t.rut}
</p>
            <div style={{
  display: 'flex',
  gap: '8px',
  flexWrap: 'wrap',
  justifyContent: 'center',
  marginTop: '10px'
}}>
  <button
    type="button"
    className="boton-principal"
    onClick={() => {
      setSeccion('trabajadores')
      editarTrabajador(t)
    }}
  >
    <Pencil size={16} />
    Editar foto
  </button>

  <button
    type="button"
    onClick={() => eliminarFotografia(t)}
  >
    <Trash2 size={16} />
    Eliminar foto
  </button>
</div>
          </div>
        ))}
      </div>
    )}
  </div>
) : (
  <div style={{ marginTop: '20px' }}>
  <div style={{
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px'
  }}>
    <h3>Registro de actividad</h3>
    <span style={{
      background: '#1e293b',
      padding: '8px 12px',
      borderRadius: '8px'
    }}>
      {auditoria.filter((registro) => {
  const termino = filtroAuditoria.toLowerCase().trim()

  return (
    (registro.accion || '').toLowerCase().includes(termino) ||
    (registro.usuario_id || '').toLowerCase().includes(termino) ||
    (JSON.stringify(registro.detalle ?? {}) || '').toLowerCase().includes(termino)
  )
}).length} resultados
    </span>
  </div>
<div style={{ marginBottom: '16px' }}>
  <input
    type="text"
    placeholder="Buscar por acción, usuario o detalle..."
    value={filtroAuditoria}
    onChange={(e) => setFiltroAuditoria(e.target.value)}
    style={{
      width: '100%',
      padding: '12px',
      borderRadius: '8px',
      border: '1px solid #334155',
      background: '#17212b',
      color: '#f8fafc',
      fontSize: '14px',
      boxSizing: 'border-box'
    }}
  />
</div>
  
  {auditoria.length === 0 ? (
    <p>No hay movimientos registrados todavía.</p>
  ) : (
    <div style={{
      display: 'grid',
      gap: '12px'
    }}>
    {auditoria
  .filter((registro) => {
    const termino = filtroAuditoria.toLowerCase().trim()

    return (
      (registro.accion || '').toLowerCase().includes(termino) ||
      (registro.usuario_id || '').toLowerCase().includes(termino) ||
      (JSON.stringify(registro.detalle ?? {}) || '').toLowerCase().includes(termino)
    )
  })
  .map((registro) => (
        <div
          key={registro.id}
          style={{
            background: '#17212b',
            border: '1px solid #334155',
            borderRadius: '10px',
            padding: '14px'
          }}
        >
          <strong style={{
            color: '#f8fafc',
            display: 'block',
            marginBottom: '8px'
          }}>
            {registro.accion}
          </strong>

          <p style={{ margin: '5px 0', color: '#cbd5e1' }}>
            <strong>Fecha:</strong>{' '}
            {registro.creado_en
              ? new Date(registro.creado_en).toLocaleString('es-CL')
              : 'Sin fecha'}
          </p>

          <p style={{
            margin: '5px 0',
            color: '#cbd5e1',
            overflowWrap: 'anywhere'
          }}>
            <strong>Usuario ID:</strong>{' '}
            {registro.usuario_id || 'No identificado'}
          </p>

          
<div style={{
  marginTop: '10px',
  color: '#cbd5e1',
  fontSize: '14px'
}}>
  <strong style={{ color: '#94a3b8' }}>Detalle:</strong>
  {registro.detalle && typeof registro.detalle === 'object' ? (
    Object.entries(registro.detalle).map(([clave, valor]) => (
      <p key={clave} style={{ margin: '6px 0', overflowWrap: 'anywhere' }}>
        <strong style={{ color: '#f8fafc' }}>
          {clave.replace(/_/g, ' ')}:
        </strong>{' '}
        {typeof valor === 'object' && valor !== null
          ? JSON.stringify(valor)
          : String(valor ?? '—')}
      </p>
    ))
  ) : (
    <p>{String(registro.detalle ?? '—')}</p>
  )}
</div>

        </div>
      ))}
    </div>
  )}
</div>
 )}
      </>
    )}

  </div>
)}
                

      </main>

      <footer>
        RUTAS DE CHILE · Plataforma de administración
      </footer>
    </div>
  )
}
