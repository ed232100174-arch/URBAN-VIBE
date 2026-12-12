import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { DecimalPipe, CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ProductosService, Producto, ItemCarrito, Pedido } from './services/productos';

type Vista = 'login' | 'registro' | 'catalogo' | 'carrito' | 'checkout' | 'admin' | 'pedidos';

interface Usuario {
  nombre: string;
  correo: string;
  clave: string;
  telefono: string;
  direccion: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, DecimalPipe, FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  private productosService = inject(ProductosService);
  private cdr = inject(ChangeDetectorRef);

  todosLosProductos: Producto[] = [];

  vistaActual: Vista = 'catalogo';
  subVistaPedidos: 'compras' | 'favoritos' = 'compras';
  carrito: ItemCarrito[] = [];
  misPedidos: Pedido[] = [];
  favoritos: Producto[] = [];
  filtroCategoria: string = 'TODOS';

  usuariosRegistrados: Usuario[] = [];

  nuevoNombre: string = '';
  nuevoCorreo: string = '';
  nuevaClave: string = '';
  nuevoTelefono: string = '';
  nuevaDireccion: string = '';

  correoIngresado: string = '';
  claveIngresada: string = '';

  usuarioAutenticado: boolean = false;
  usuarioActivo: Usuario | null = null;
  esAdmin: boolean = false;

  datosEnvio = {
    nombre: '',
    telefono: '',
    direccion: ''
  };

  metodoPago: string = 'tarjeta';

  datosTarjeta = {
    titular: '',
    numero: '',
    cvv: '',
    mes: '',
    anio: '',
    guardar: false
  };

  listaMeses: string[] = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
  listaAnios: string[] = ['2026', '2027', '2028', '2029', '2030', '2031', '2032'];

  mostrarModalExito: boolean = false;

  productoSeleccionado: Producto | null = null;
  tallaSeleccionadaModal: string = 'M';
  cantidadModal: number = 1;

  modoEdicion: boolean = false;
  productoEditandoId: string | null = null;

  mensajeErrorAuth: string = '';
  mensajeExitoAuth: string = '';
  mensajeErrorAdmin: string = '';
  mensajeExitoAdmin: string = '';

  nuevoProducto: Producto = {
    nombre: '',
    subtitulo: '',
    categoria: 'Hombre',
    estilo: 'Oversize',
    precio: 0,
    precioOriginal: 0,
    descuentoBadge: '',
    stockMensaje: '',
    tallas: ['S', 'M', 'L', 'XL'],
    imagenUrl: ''
  };

  async ngOnInit() {
    const usuariosGuardados = localStorage.getItem('urbanvibe_usuarios');
    if (usuariosGuardados) {
      this.usuariosRegistrados = JSON.parse(usuariosGuardados);
    }

    const favGuardados = localStorage.getItem('urbanvibe_favoritos');
    if (favGuardados) {
      this.favoritos = JSON.parse(favGuardados);
    }

    const sesionGuardada = localStorage.getItem('urbanvibe_sesion');
    if (sesionGuardada) {
      const datosSesion = JSON.parse(sesionGuardada);
      this.usuarioAutenticado = true;
      this.usuarioActivo = datosSesion.usuario;
      this.esAdmin = datosSesion.esAdmin;
    }

    await this.cargarProductos();
    if (this.usuarioActivo) {
      await this.cargarPedidos();
    }
  }

  async cargarProductos() {
    try {
      this.todosLosProductos = await this.productosService.obtenerTodos();
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al cargar productos desde Firebase:', error);
    }
  }

  async cargarPedidos() {
    if (!this.usuarioActivo) {
      this.misPedidos = [];
      return;
    }

    try {
      if (this.esAdmin) {
        this.misPedidos = await this.productosService.obtenerTodosLosPedidos();
        this.subVistaPedidos = 'compras';
      } else {
        this.misPedidos = await this.productosService.obtenerPedidosPorUsuario(this.usuarioActivo.correo);
      }
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al cargar pedidos desde Firebase:', error);
    }
  }

  async cambiarEstadoPedido(pedido: Pedido, nuevoEstado: string) {
    if (!pedido.id) return;

    try {
      await this.productosService.actualizarEstadoPedido(pedido.id, nuevoEstado);
      pedido.estado = nuevoEstado;
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al actualizar estado del pedido:', error);
      alert('No se pudo actualizar el estado en Firebase. Revisa tu conexión o permisos.');
    }
  }

  cambiarVista(vista: Vista) {
    if (this.esAdmin && (vista === 'carrito' || vista === 'checkout')) {
      vista = 'pedidos';
    }

    this.vistaActual = vista;
    this.mensajeErrorAuth = '';
    this.mensajeExitoAuth = '';
    this.mensajeErrorAdmin = '';
    this.mensajeExitoAdmin = '';

    if (vista === 'checkout' && this.usuarioActivo) {
      this.datosEnvio.nombre = this.usuarioActivo.nombre;
      this.datosEnvio.telefono = this.usuarioActivo.telefono;
      this.datosEnvio.direccion = this.usuarioActivo.direccion;
    }

    if (vista === 'catalogo') {
      this.cargarProductos();
    }

    if (vista === 'pedidos') {
      this.cargarPedidos();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  filtrarPorCategoria(filtro: string) {
    this.filtroCategoria = filtro;
  }

  obtenerProductosFiltrados(): Producto[] {
    const filtroLimpio = (this.filtroCategoria || 'TODOS').trim().toUpperCase();

    if (!filtroLimpio || filtroLimpio === 'TODOS') {
      return this.todosLosProductos;
    }

    return this.todosLosProductos.filter(p => {
      const cat = (p.categoria || '').trim().toUpperCase();
      const est = (p.estilo || '').trim().toUpperCase();
      return cat === filtroLimpio || est === filtroLimpio;
    });
  }

  obtenerSugerencias(productoActual: Producto): Producto[] {
    return this.todosLosProductos.filter(
      p => p.id !== productoActual.id && p.categoria === productoActual.categoria
    );
  }

  // FAVORITOS
  esFavorito(producto: Producto): boolean {
    return this.favoritos.some(
      f => (f.id && producto.id && f.id === producto.id) || f.nombre === producto.nombre
    );
  }

  toggleFavorito(producto: Producto, event?: Event) {
    if (event) event.stopPropagation();

    if (this.esFavorito(producto)) {
      this.favoritos = this.favoritos.filter(
        f => !((f.id && producto.id && f.id === producto.id) || f.nombre === producto.nombre)
      );
    } else {
      this.favoritos.push(producto);
    }
    localStorage.setItem('urbanvibe_favoritos', JSON.stringify(this.favoritos));
  }

  abrirModalProducto(p: Producto) {
    this.productoSeleccionado = p;
    this.tallaSeleccionadaModal = (p.tallas && p.tallas.length > 0) ? p.tallas[0] : 'M';
    this.cantidadModal = 1;
  }

  cerrarModalProducto() {
    this.productoSeleccionado = null;
  }

  agregarModalAlCarrito() {
    if (!this.productoSeleccionado || this.esAdmin) return;

    const itemExistente = this.carrito.find(
      item => item.producto.id === this.productoSeleccionado?.id && item.tallaSeleccionada === this.tallaSeleccionadaModal
    );

    if (itemExistente) {
      itemExistente.cantidad += this.cantidadModal;
    } else {
      this.carrito.push({
        producto: this.productoSeleccionado,
        tallaSeleccionada: this.tallaSeleccionadaModal,
        cantidad: this.cantidadModal
      });
    }

    this.cerrarModalProducto();
  }

  validarDominioCorreo(correo: string): boolean {
    const dominiosPermitidos = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com', 'urbanvibe.com'];
    const partes = correo.toLowerCase().split('@');
    if (partes.length !== 2) return false;
    return dominiosPermitidos.includes(partes[1]);
  }

  registrarUsuario() {
    this.mensajeErrorAuth = '';
    this.mensajeExitoAuth = '';

    if (!this.nuevoNombre || !this.nuevoCorreo || !this.nuevaClave || !this.nuevoTelefono || !this.nuevaDireccion) {
      this.mensajeErrorAuth = 'Por favor completa todos los campos del registro.';
      return;
    }

    if (!this.validarDominioCorreo(this.nuevoCorreo)) {
      this.mensajeErrorAuth = 'Ingresa un correo válido (Google, Hotmail, Outlook, iCloud o Yahoo).';
      return;
    }

    const existe = this.usuariosRegistrados.some(
      u => u.correo.toLowerCase() === this.nuevoCorreo.toLowerCase().trim()
    );

    if (existe) {
      this.mensajeErrorAuth = 'Este correo ya se encuentra registrado.';
      return;
    }

    const nuevoUsuario: Usuario = {
      nombre: this.nuevoNombre.trim(),
      correo: this.nuevoCorreo.toLowerCase().trim(),
      clave: this.nuevaClave,
      telefono: this.nuevoTelefono.trim(),
      direccion: this.nuevaDireccion.trim()
    };

    this.usuariosRegistrados.push(nuevoUsuario);
    localStorage.setItem('urbanvibe_usuarios', JSON.stringify(this.usuariosRegistrados));

    this.mensajeExitoAuth = '¡Cuenta creada con éxito! Inicia sesión para continuar.';
    this.limpiarFormularios();
    setTimeout(() => this.cambiarVista('login'), 1200);
  }

  async procesarLogin() {
    this.mensajeErrorAuth = '';
    this.mensajeExitoAuth = '';

    if (!this.correoIngresado || !this.claveIngresada) {
      this.mensajeErrorAuth = 'Por favor ingresa tu correo y contraseña.';
      return;
    }

    const correo = this.correoIngresado.toLowerCase().trim();

    if (correo === 'admin@urbanvibe.com' || correo === 'ed232100174-arch@urbanvibe.com') {
      if (this.claveIngresada === 'admin123' || this.claveIngresada === '123456') {
        this.usuarioAutenticado = true;
        this.esAdmin = true;
        this.carrito = [];
        this.usuarioActivo = {
          nombre: 'Administrador',
          correo: correo,
          clave: '',
          telefono: '0000-0000',
          direccion: 'Oficina Central Urban Vibe'
        };

        localStorage.setItem('urbanvibe_sesion', JSON.stringify({
          usuario: this.usuarioActivo,
          esAdmin: true
        }));

        await this.cargarPedidos();
        this.cambiarVista('pedidos');
        return;
      } else {
        this.mensajeErrorAuth = 'La contraseña de administrador es incorrecta.';
        return;
      }
    }

    const usuarioEncontrado = this.usuariosRegistrados.find(
      u => u.correo.toLowerCase() === correo
    );

    if (!usuarioEncontrado) {
      this.mensajeErrorAuth = 'Esta cuenta no existe. Por favor crea una cuenta primero.';
      return;
    }

    if (usuarioEncontrado.clave !== this.claveIngresada) {
      this.mensajeErrorAuth = 'La contraseña ingresada es incorrecta.';
      return;
    }

    this.usuarioAutenticado = true;
    this.esAdmin = false;
    this.usuarioActivo = usuarioEncontrado;

    localStorage.setItem('urbanvibe_sesion', JSON.stringify({
      usuario: this.usuarioActivo,
      esAdmin: false
    }));

    await this.cargarPedidos();
    this.limpiarFormularios();
    this.cambiarVista('catalogo');
  }

  cerrarSesion() {
    this.usuarioAutenticado = false;
    this.esAdmin = false;
    this.usuarioActivo = null;
    this.misPedidos = [];
    this.carrito = [];

    localStorage.removeItem('urbanvibe_sesion');

    this.limpiarFormularios();
    this.cambiarVista('catalogo');
  }

  limpiarFormularios() {
    this.correoIngresado = '';
    this.claveIngresada = '';
    this.nuevoNombre = '';
    this.nuevoCorreo = '';
    this.nuevaClave = '';
    this.nuevoTelefono = '';
    this.nuevaDireccion = '';
  }

  agregarAlCarritoDirecto(producto: Producto, event: Event) {
    event.stopPropagation();
    if (this.esAdmin) return;

    const talla = (producto.tallas && producto.tallas.length > 0) ? producto.tallas[0] : 'M';
    const itemExistente = this.carrito.find(
      item => item.producto.id === producto.id && item.tallaSeleccionada === talla
    );

    if (itemExistente) {
      itemExistente.cantidad++;
    } else {
      this.carrito.push({ producto, tallaSeleccionada: talla, cantidad: 1 });
    }
  }

  cambiarCantidad(item: ItemCarrito, cambio: number) {
    item.cantidad += cambio;
    if (item.cantidad <= 0) {
      this.carrito = this.carrito.filter(i => i !== item);
    }
  }

  obtenerSubtotal(): number {
    return this.carrito.reduce((sum, item) => sum + (item.producto.precio * item.cantidad), 0);
  }

  obtenerTotal(): number {
    const envio = 5.00;
    return this.obtenerSubtotal() + (this.carrito.length > 0 ? envio : 0);
  }

  procederAlPago(): void {
    if (!this.usuarioAutenticado) {
      this.mensajeErrorAuth = 'Para finalizar la compra debes iniciar sesión.';
      this.cambiarVista('login');
    } else {
      this.cambiarVista('checkout');
    }
  }

  formatearNumeroTarjeta(event: any): void {
    let valor = event.target.value.replace(/\D/g, '');
    valor = valor.substring(0, 16);
    const bloques = valor.match(/.{1,4}/g);
    this.datosTarjeta.numero = bloques ? bloques.join('-') : valor;
  }

  validarPago(): boolean {
    if (!this.datosEnvio.nombre || !this.datosEnvio.telefono || !this.datosEnvio.direccion) {
      return false;
    }

    if (this.metodoPago === 'tarjeta') {
      const numLimpio = this.datosTarjeta.numero.replace(/-/g, '');
      return (
        this.datosTarjeta.titular.trim() !== '' &&
        numLimpio.length >= 15 &&
        this.datosTarjeta.cvv.length >= 3 &&
        this.datosTarjeta.mes !== '' &&
        this.datosTarjeta.anio !== ''
      );
    }
    return true;
  }

  async confirmarPago(): Promise<void> {
    if (!this.validarPago()) {
      alert('Por favor completa todos los datos obligatorios de envío y tarjeta.');
      return;
    }

    if (!this.usuarioActivo) {
      alert('Debes iniciar sesión para registrar tu pedido.');
      this.cambiarVista('login');
      return;
    }

    const nuevoPedido: Pedido = {
      correoUsuario: this.usuarioActivo.correo.trim().toLowerCase(),
      nombreDestinatario: this.datosEnvio.nombre.trim(),
      direccion: this.datosEnvio.direccion.trim(),
      telefono: this.datosEnvio.telefono.trim(),
      items: JSON.parse(JSON.stringify(this.carrito)),
      total: this.obtenerTotal(),
      fecha: new Date().toLocaleDateString('es-SV'),
      estado: 'En preparación'
    };

    try {
      const idGenerado = await this.productosService.guardarPedido(nuevoPedido);
      nuevoPedido.id = idGenerado;
      this.misPedidos = [nuevoPedido, ...this.misPedidos];
      await this.cargarPedidos();

      this.mostrarModalExito = true;
      this.datosTarjeta = { titular: '', numero: '', cvv: '', mes: '', anio: '', guardar: false };
      this.carrito = [];
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error al guardar el pedido en Firebase:', error);
      alert('Error al guardar el pedido en Firebase. Verifica las reglas de Firestore o tu conexión.');
    }
  }

  cerrarModalExito(): void {
    this.mostrarModalExito = false;
    this.subVistaPedidos = 'compras';
    this.cambiarVista('pedidos');
  }

  prepararEdicion(producto: Producto, event: Event) {
    event.stopPropagation();
    this.modoEdicion = true;
    this.productoEditandoId = producto.id || null;
    this.nuevoProducto = { ...producto };
    this.cambiarVista('admin');
  }

  async guardarNuevoProducto(): Promise<void> {
    this.mensajeErrorAdmin = '';
    this.mensajeExitoAdmin = '';

    if (!this.nuevoProducto.nombre || !this.nuevoProducto.precio || this.nuevoProducto.precio <= 0) {
      this.mensajeErrorAdmin = 'Ingresa el nombre y un precio válido mayor a 0.';
      return;
    }

    if (!this.nuevoProducto.imagenUrl) {
      this.nuevoProducto.imagenUrl = 'https://dynamobrand.co/cdn/shop/files/0477.jpg?v=1784044249&width=800';
    }

    if (!this.nuevoProducto.tallas || this.nuevoProducto.tallas.length === 0) {
      this.nuevoProducto.tallas = ['S', 'M', 'L', 'XL'];
    }

    try {
      if (this.modoEdicion && this.productoEditandoId) {
        await this.productosService.editar(this.productoEditandoId, this.nuevoProducto);
        this.mensajeExitoAdmin = '¡Prenda actualizada correctamente!';
      } else {
        await this.productosService.agregar(this.nuevoProducto);
        this.mensajeExitoAdmin = '¡Prenda guardada con éxito en el catálogo!';
      }
      await this.cargarProductos();
      this.resetearFormularioAdmin();
    } catch (error) {
      console.error('Error guardando en Firebase:', error);
      this.mensajeErrorAdmin = 'Error de conexión con Firebase. Verifica tus permisos o conexión.';
    }
  }

  resetearFormularioAdmin() {
    this.nuevoProducto = {
      nombre: '',
      subtitulo: '',
      categoria: 'Hombre',
      estilo: 'Oversize',
      precio: 0,
      precioOriginal: 0,
      descuentoBadge: '',
      stockMensaje: '',
      tallas: ['S', 'M', 'L', 'XL'],
      imagenUrl: ''
    };
    this.modoEdicion = false;
    this.productoEditandoId = null;

    setTimeout(() => {
      this.mensajeExitoAdmin = '';
      this.filtroCategoria = 'TODOS';
      this.cambiarVista('catalogo');
    }, 800);
  }

  async eliminarPrenda(id?: string, event?: Event): Promise<void> {
    if (event) event.stopPropagation();
    if (id) {
      try {
        await this.productosService.eliminar(id);
        await this.cargarProductos();
      } catch (error) {
        console.error('Error al eliminar prenda:', error);
      }
    }
  }
}
