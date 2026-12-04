jQuery(window).on('load', function(){
	var $ = jQuery;
	var isDragging = false;
	function strip_tags( str )
	{
		return (new String(str)).replace(/<[^>]*>/g,'');
	} // strip_tags

	var reports = []; //Array of reports used to hide or display items from reports

	// Sales Reports
	window[ 'ms_reload_report' ] = function( e ){
		var e  			  = $(e),
			report_id 	  = e.attr( 'report' ),
			report  	  = reports[ report_id ],
			datasets 	  = [],
			container_id  = '#'+e.attr( 'container' ),
			type 		  = e.attr( 'chart_type' ),
			checked_items = $( 'input[report="'+report_id+'"]:CHECKED' ),
			dataObj;

		checked_items.each( function(){
			var i = $(this).attr( 'item' );
			if( type == 'Pie' ) datasets.push( report[ i ] );
			else datasets.push( report.datasets[ i ] );
		} );

		if ( type == 'Pie' ) dataObj = datasets;
		else dataObj = { 'labels' : report.labels, 'datasets' : datasets };

		new Chart( $( container_id ).find( 'canvas' ).get(0).getContext( '2d' ) )[ type ]( dataObj, { scaleStartValue: 0 } );
	};

	window[ 'ms_load_report' ] = function( el, id, title, data, type, label, value, empty_text ){
		function get_random_color() {
			var letters = '0123456789ABCDEF'.split('');
			var color = '#';
			for (var i = 0; i < 6; i++ ) {
				color += letters[Math.round(Math.random() * 15)];
			}
			return color;
		};

		function localized_text( key, fallback ){
			if( typeof ms_global != 'undefined' && ms_global[ key ] ){
				return ms_global[ key ];
			}
			return fallback;
		}

		function render_status( container, title, message ){
			container.empty()
				.append( $('<div/>').addClass('ms-chart-title').text( title ) )
				.append( $('<div/>').addClass('ms-chart-message').text( message ) );
		}

		if(el.checked){
			var container = $( '#'+id ),
				state = container.attr( 'data-ms-report-state' );

			if( container.children().length && ( state == 'chart' || state == 'loading' ) ){
				container.show();
			}else{
				if( typeof ms_global != 'undefined' ){
					var from  = $( '[name="from_year"]' ).val()+'-'+$( '[name="from_month"]' ).val()+'-'+$( '[name="from_day"]' ).val(),
						to    = $( '[name="to_year"]' ).val()+'-'+$( '[name="to_month"]' ).val()+'-'+$( '[name="to_day"]' ).val();

					container.attr( 'data-ms-report-state', 'loading' );
					render_status( container, title, localized_text( 'report_loading', 'Loading...' ) );
					container.show();

					var request = jQuery.getJSON( ms_global.aurl, { 'ms-action' : 'paypal-data', 'data' : data, 'from' : from, 'to' : to, '_wpnonce' : ms_global.nonce_pd }, (function( id, title, type, label, value, empty_text ){
							return function( data ){
										if( ! Array.isArray( data ) || data.length === 0 ){
											container.attr( 'data-ms-report-state', 'empty' );
											render_status( container, title, empty_text ? empty_text : localized_text( 'report_empty', 'No data for the selected period.' ) );
											return;
										}

										var datasets = [],
											dataObj,
											legend = $('<div/>'),
											color,
											tmp,
											index = reports.length;


										for( var i in data ){
											var v = (data[ i ][ value ]*1).toFixed(2);
											if( typeof tmp == 'undefined' || tmp == null || data[ i ][ label ] != tmp ){
												color 	= get_random_color();
												tmp 	= data[ i ][ label ];
												legend.append(
													$('<div/>').css( { 'float' : 'left', 'padding-right' : '5px' } ).append(
														$('<input/>', { type : 'checkbox' })
															.prop( 'checked', true )
															.attr( { 'chart_type' : type, 'container' : id, 'report' : index, 'item' : i } )
															.on( 'click', function(){ ms_reload_report( this ); } )
													)
												);
												legend.append( $('<div/>').addClass( 'ms-legend-color' ).css( 'background', color ) );
												legend.append( $('<div/>').addClass( 'ms-legend-text' ).text( tmp ) );
												legend.append( $('<br/>') );
												if( type == 'Pie' ) datasets.push( { 'value' : v, 'color' : color } );
												else datasets.push( { 'fillColor' : color, 'strokeColor' : color, data:[ v ] } );

											}else{
												datasets[ datasets.length - 1][ 'data' ].push( v );
											}
										}

										var e = $( '#'+id );
										e.empty()
											.append( $('<div/>').addClass( 'ms-chart-title' ).text( title ) )
											.append( $('<div/>').addClass( 'ms-chart-legend' ) )
											.append( $('<div/>').css( 'float', 'left' ).append( $('<canvas/>').attr( { 'width' : 400, 'height' : 400 } ) ) )
											.append( $('<div/>').css( 'clear', 'both' ) );

										// Create legend
										legend.children().appendTo( e.find( '.ms-chart-legend' ) );

										if( type == 'Pie' ) dataObj = datasets;
										else dataObj = { 'labels' : [ 'Currencies' ], 'datasets' : datasets };

										reports[index] = dataObj;
										var chartObj = new Chart( e.find( 'canvas' ).get(0).getContext( '2d' ) )[ type ]( dataObj );
										container.attr( 'data-ms-report-state', 'chart' );
										e.show();
									}
						})( id, title, type, label, value, empty_text )
					);

					if( request && typeof request.fail == 'function' ){
						request.fail( function( jqXHR, textStatus, errorThrown ){
							container.attr( 'data-ms-report-state', 'error' );
							render_status( container, title, localized_text( 'report_error', 'The report could not be loaded.' ) );
							if( window.console && window.console.error ){
								window.console.error( 'Music Store: the report request failed.', textStatus, errorThrown );
							}
						});
					}
				}
			}
		}else{
			$( '#'+id ).hide();
		}
	};

	// Methods definition

	window[ 'ms_filtering_products_list' ] = function( e ){
		var $form = $( e ).closest( 'form' );
		var action = ($form.attr('action') || window.location.href).split('#')[0];

		$form.attr('action', action + '#ms_filtering_products_list');
		$form.submit();
	};

	window[ 'ms_display_more_info' ] = function( e ){
		e = $( e );
		e.parent().hide().siblings( '.ms_more_info' ).show();
	};

	window[ 'ms_hide_more_info' ] = function( e ){
		e = $( e );
		e.parent().hide().siblings( '.ms_more_info_hndl' ).show();
	};

	window['ms_remove'] = function(e){
		if (!isDragging) $(e).parents('.ms-property-container').remove();
		else isDragging = false;
	};

	window['ms_select_element'] = function(e, add_to, new_element_name){
		var v = e.options[e.selectedIndex].value,
			t = e.options[e.selectedIndex].text;
		if(v != 'none'){
			$('#'+add_to).append(
				$('<li/>').addClass( 'ms-property-container' )
					.append(
						$('<input/>', { type : 'hidden' } ).attr( 'name', new_element_name+'[]' ).val( v )
					)
					.append(
						$('<input/>', { type : 'button' } ).addClass( 'button' ).val( t + ' [x]' ).on( 'click', function(){ ms_remove( this ); } )
					)
			);
		}
	};

	window['ms_add_element'] = function(input_id, add_to, new_element_name){
		var n = $('#'+input_id),
			v = strip_tags(n.val());

		n.val('');
		if( !/^\s*$/.test(v)){
			$('#'+add_to).append(
				$('<li/>').addClass( 'ms-property-container' )
					.append(
						$('<input/>', { type : 'hidden' } ).attr( 'name', new_element_name+'[]' ).val( v )
					)
					.append(
						$('<input/>', { type : 'button' } ).addClass( 'button' ).val( v + ' [x]' ).on( 'click', function(){ ms_remove( this ); } )
					)
			);
		}
	};

	window ['open_insertion_music_store_window'] = function(){
		var tags = music_store.tags,
			cont = $(tags);

		cont.dialog({
			dialogClass: 'wp-dialog',
			modal: true,
			closeOnEscape: true,
			close: function(){
				$(this).remove();
			},
			buttons: [
				{text: 'OK', click: function() {
					var a   = $('#artist'),
						b   = $('#album'),
						c 	= $('#columns'),
						g   = $('#genre'),
						l   = $('#load'),
						sc  = '[music_store';

					var v = c.val();
					if(/\d+/.test(v) && v > 1) sc += ' columns='+v;
					if(l[0].selectedIndex) sc += ' load="'+l[0].options[l[0].selectedIndex].value+'"';
					if(g[0].selectedIndex) sc += ' genre='+g[0].options[g[0].selectedIndex].value;
					if(a[0].selectedIndex) sc += ' artist='+a[0].options[a[0].selectedIndex].value;
					if(b[0].selectedIndex) sc += ' album='+b[0].options[b[0].selectedIndex].value;
					sc += ']';
					if(send_to_editor) send_to_editor(sc);
					$(this).dialog("close");
				}}
			]
		});
	};

    window ['open_insertion_music_store_product_window'] = function(){
		var tags = music_store.tags_p,
			cont = $(tags);

		cont.dialog({
			dialogClass: 'wp-dialog',
			modal: true,
			closeOnEscape: true,
			close: function(){
				$(this).remove();
			},
			buttons: [
				{text: 'OK', click: function() {
					var id  = $('#product_id').val(),
						sc  = '[music_store_product id="'+id+'"]';

					if(send_to_editor) send_to_editor(sc);
					$(this).dialog("close");
				}}
			]
		});
	};

    window ['open_insertion_music_store_product_list_window'] = function(){
		var tags = music_store.tags_l,
			cont = $(tags);

		cont.dialog({
			dialogClass: 'wp-dialog',
			modal: true,
			closeOnEscape: true,
			close: function(){
				$(this).remove();
			},
			buttons: [
				{text: 'OK', click: function() {
					var list_type  = $('#list_type').val(),
						columns    = $('#columns').val(),
						number     = $('#number');

					if( /^\s*$/.test( columns ) || isNaN( columns * 1 ) || (columns * 1) < 1 )	columns = 1;
					columns *= 1;

					if( /^\s*$/.test( number ) || isNaN( number * 1 ) || (number * 1) < 1 )	number = 3;
					number *= 1;

					if(send_to_editor) send_to_editor( '[music_store_product_list columns="'+columns+'" number="'+number+'" type="'+list_type+'"]');
					$(this).dialog("close");
				}}
			]
		});
	};

	window ['insert_music_store_sales_counter'] = function(){
		var tags = music_store.tags_c,
			cont = $(tags);

		cont.dialog({
			dialogClass: 'wp-dialog',
			modal: true,
			closeOnEscape: true,
			close: function(){
				$(this).remove();
			},
			buttons: [
				{text: 'OK', click: function() {
					var style  = $('[name="style"]:checked').val(),
						min_length = $('#min_length').val(),
						number     = $('#number');

					if( /^\s*$/.test( min_length ) || isNaN( min_length * 1 ) || (min_length * 1) < 1 )	min_length = 3;
					min_length *= 1;


					if(send_to_editor) send_to_editor( '[music_store_sales_counter min_length="'+min_length+'" style="'+style+'"]');
					$(this).dialog("close");
				}}
			]
		});
	};

	window['delete_purchase'] = function(id){
		if(confirm('Are you sure to delete the purchase record?')){
			var f = $('#purchase_form');
			f.append( $('<input/>', { type : 'hidden' } ).attr( 'name', 'delete_purchase_id' ).val( String( id ) ) );
			f[0].submit();
		}
	};

	window['resend_email'] = function(id){
		var f = $('#purchase_form');
		f.append( $('<input/>', { type : 'hidden' } ).attr( 'name', 'resend_purchase_id' ).val( String( id ) ) );
		f[0].submit();
	};

	window['reset_purchase'] = function(id){
		var f = $('#purchase_form');
		f.append( $('<input/>', { type : 'hidden' } ).attr( 'name', 'reset_purchase_id' ).val( String( id ) ) );
		f[0].submit();
	};

	window['show_purchase'] = function(id){
		var f = $('#purchase_form');
		f.append( $('<input/>', { type : 'hidden' } ).attr( 'name', 'show_purchase_id' ).val( String( id ) ) );
		f[0].submit();
	};

	function ms_display_alert() {
		alert( 'As long as the WooCommerce integration is enabled, this section will remain disabled.' );
	}

	window['ms_submit_settings'] = function(e){
		if (typeof window['ms_save_settings_scroll'] === 'function') { window['ms_save_settings_scroll'](); }
		e.form.submit();
	};

	// Main application
	jQuery('.product-data').on('click', function(evt){
		if($(evt.target).hasClass('button_for_upload')){
			var file_path_field = $(evt.target).parent().find('.file_path');
			var media = wp.media({
					title: 'Select Media File',
					button: {
					text: 'Select Item'
					},
					multiple: false
			}).on('select',
				(function( field ){
					return function() {
						var attachment = media.state().get('selection').first().toJSON(),
							size = ('cover' in music_store) ? music_store['cover'] : 'medium';

						if( typeof attachment[ 'sizes' ] != 'undefined' && typeof attachment[ 'sizes' ][ size ] != 'undefined' )
						{
							var url = attachment[ 'sizes' ][ size ].url;
						}
						else
						{
							var url = attachment.url;
						}

						field.val( url );
					};
				})( file_path_field )
			).open();
			return false;
		}
	});
	$( '#ms_layout' ).on('change',
		function()
		{
			var e = $( this ).find( ':selected' ),
				thumbnail_url = e.attr( 'thumbnail' );

			var thumbnail = $( '#ms_layout_thumbnail' );

			thumbnail.empty();

			if( typeof thumbnail_url != 'undefined' && thumbnail_url ){
				thumbnail.append(
					$('<img/>').attr( 'src', thumbnail_url ).attr( 'title', e.text() )
				)
			}
		}
	);
	$( document ).on( 'change', '[name="ms_woocommerce_integration"]', function(){
		let selector = '.music-store-settings .postbox:not(.ms-woocommerce-integration) tr:not(.ms-woocommerce-integration)';
		if ( this.checked ) {
			$(selector).css( {'opacity': 0.5} )
			.on('click', ms_display_alert)
			.find(':input').attr('readonly', true ).css('pointer-events', 'none');
		} else {
			$(selector).off('click', ms_display_alert);
			$(selector).css( {'opacity': 1} ).find(':input').attr('readonly', false).css('pointer-events', 'auto');
		}
	} );
	try
	{
		$( '#ms_artist_list' ).sortable({start:function(){isDragging = true}, stop:function(){setTimeout(function(){ isDragging = false; }, 10);}, cancel:''});
		$( '#ms_album_list' ).sortable({start:function(){isDragging = true}, stop:function(){setTimeout(function(){ isDragging = false; }, 10);}, cancel:''});
	}
	catch(err)
	{}
	$( '[name="ms_woocommerce_integration"]' ).trigger('change');
});

/* ==========================================================================
 * Music Store settings page
 *
 * - The "Update Settings" button floats over the page (see ms-admin.css).
 * - The scroll position is stored before saving and restored once the page is
 *   reloaded, so the user lands exactly where the form was left.
 * - The "Settings Updated" notice is shown as a frame in the middle of the
 *   screen and it is removed with any click.
 * ========================================================================== */
(function(){
	var KEY = 'ms_settings_scroll_position';
	var MAX_AGE = 120000;

	function storage(){
		try { return window.sessionStorage; } catch(e){ return null; }
	}

	function scrollPosition(){
		return window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || document.body.scrollTop || 0;
	}

	function saveScrollPosition(){
		var s = storage();
		if(!s){ return; }
		try {
			s.setItem(KEY, JSON.stringify({y: scrollPosition(), t: (new Date()).getTime()}));
		} catch(e){}
	}

	function takeScrollPosition(){
		var s = storage();
		if(!s){ return null; }
		try {
			var raw = s.getItem(KEY);
			if(!raw){ return null; }
			s.removeItem(KEY);
			var data = JSON.parse(raw);
			if(!data || typeof data.y !== 'number' || isNaN(data.y)){ return null; }
			if((new Date()).getTime() - data.t > MAX_AGE){ return null; }
			return data.y;
		} catch(e){ return null; }
	}

	window['ms_save_settings_scroll'] = saveScrollPosition;

	function restoreScrollPosition(y){
		var stopped = false;
		function go(){ if(!stopped){ window.scrollTo(0, y); } }
		function stop(){ stopped = true; }
		go();
		if(window.requestAnimationFrame){ window.requestAnimationFrame(go); }
		window.setTimeout(go, 150);
		window.setTimeout(go, 600);
		window.addEventListener('load', go);
		['wheel','touchstart','keydown','mousedown'].forEach(function(evt){
			window.addEventListener(evt, stop, {once:true, passive:true});
		});
	}

	function dismissNotice(){
		var notice = document.querySelector('.ms-settings-updated-notice');
		if(notice && notice.parentNode){ notice.parentNode.removeChild(notice); }
		var backdrop = document.querySelector('.ms-settings-updated-backdrop');
		if(backdrop && backdrop.parentNode){ backdrop.parentNode.removeChild(backdrop); }
	}

	function showNotice(){
		var notice = document.querySelector('.ms-settings-updated-notice');
		if(!notice || document.querySelector('.ms-settings-updated-backdrop')){ return; }
		var backdrop = document.createElement('div');
		backdrop.className = 'ms-settings-updated-backdrop';
		document.body.appendChild(backdrop);
	}

	/* Any click removes the confirmation frame. */
	document.addEventListener('click', dismissNotice, true);
	document.addEventListener('keydown', function(e){
		if(e.key === 'Escape' || e.keyCode === 27){ dismissNotice(); }
	}, true);

	/* The settings form is submitted programmatically (form.submit() does not
	   fire the submit event), so the position is stored from both paths. */
	document.addEventListener('submit', function(e){
		var f = e.target;
		if(f && f.classList && f.classList.contains('music-store-settings')){ saveScrollPosition(); }
	}, true);

	function boot(){
		showNotice();
		var y = takeScrollPosition();
		if(y !== null){ restoreScrollPosition(y); }
	}

	if(document.readyState === 'loading'){
		document.addEventListener('DOMContentLoaded', boot);
	} else {
		boot();
	}
})();

/* ==========================================================================
 * Music Store sales report page
 *
 * Progressive enhancement of the results section. The markup is printed by
 * the plugin and is not modified on the server side, so the page keeps
 * working when this script is not available:
 * - the sales table is wrapped in its own scroll container and every cell
 *   receives the label of its column, so the table can be rendered as
 *   stacked cards on narrow screens (see ms-admin.css);
 * - the "Products List" radios are grouped into labelled segments;
 * - the buttons of every row are grouped, and the destructive one is marked;
 * - the purchase date is displayed in a readable format, keeping the
 *   original value in the title attribute.
 * ========================================================================== */
(function(){
	'use strict';

	var form = document.querySelector('#purchase_form');
	if(!form || !document.querySelector('#charts_content')){ return; }

	var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

	function textOf(node){
		return (node.textContent || '').replace(/\s+/g, ' ').trim();
	}

	/* Wrap the sales table, so it can scroll on its own on wide screens. */
	function wrapTable(){
		var table = form.querySelector('table.form-table');
		if(!table){ return null; }
		if(table.parentNode && table.parentNode.className === 'ms-table-scroll'){ return table; }

		var wrapper = document.createElement('div');
		wrapper.className = 'ms-table-scroll';
		table.parentNode.insertBefore(wrapper, table);
		wrapper.appendChild(table);

		return table;
	}

	/* Copy the column headers into the cells, as data-label attributes. */
	function labelCells(table){
		var headers = [],
			ths = table.querySelectorAll('thead th'),
			rows = table.querySelectorAll('tbody tr'),
			i, r, c;

		for(i = 0; i < ths.length; i++){ headers.push(textOf(ths[i])); }

		for(r = 0; r < rows.length; r++){
			var cells = rows[r].cells;
			for(c = 0; c < cells.length; c++){
				if(cells[c].hasAttribute('colspan') || !headers[c]){ continue; }
				cells[c].setAttribute('data-label', headers[c]);
			}
		}
	}

	/* Class hooks for the stylesheet, derived from the column labels. */
	function classifyCells(table){
		var rows = table.querySelectorAll('tbody tr'),
			ths = table.querySelectorAll('thead th'),
			r, c;

		for(r = 0; r < rows.length; r++){
			var cells = rows[r].cells;
			for(c = 0; c < cells.length; c++){
				var label = (cells[c].getAttribute('data-label') || '').toLowerCase();
				if(!label){ continue; }

				cells[c].classList.add('ms-cell-' + label.replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''));
				if(/amount|average|total/.test(label)){ cells[c].classList.add('ms-cell-number'); }
			}
		}

		for(c = 0; c < ths.length; c++){
			if(/amount|average|total/.test(textOf(ths[c]).toLowerCase())){ ths[c].classList.add('ms-cell-number'); }
		}
	}

	/* "2026-11-11 00:00:00" becomes "11 Nov 2026", with the time below. */
	function formatDates(table){
		var cells = table.querySelectorAll('tbody td.ms-cell-date'),
			i;

		for(i = 0; i < cells.length; i++){
			var raw = textOf(cells[i]),
				match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(raw);

			if(!match){ continue; }

			cells[i].setAttribute('title', raw);
			cells[i].textContent = '';

			var date = document.createElement('span');
			date.className = 'ms-date';
			date.textContent = match[3] + ' ' + MONTHS[parseInt(match[2], 10) - 1] + ' ' + match[1];
			cells[i].appendChild(date);

			if(match[4] && (match[4] !== '00' || match[5] !== '00')){
				var time = document.createElement('span');
				time.className = 'ms-time';
				time.textContent = match[4] + ':' + match[5];
				cells[i].appendChild(time);
			}
		}
	}

	/* The currency code is displayed as a badge. */
	function badgeCurrencies(table){
		var cells = table.querySelectorAll('tbody td.ms-cell-currency'),
			i;

		for(i = 0; i < cells.length; i++){
			var value = textOf(cells[i]);
			if(!value){ continue; }

			cells[i].textContent = '';

			var badge = document.createElement('span');
			badge.className = 'ms-badge';
			badge.textContent = value;
			cells[i].appendChild(badge);
		}
	}

	/* The row that reports an empty result is marked, to keep it centred. */
	function markEmptyRows(table){
		var cells = table.querySelectorAll('tbody td[colspan]'),
			i;

		for(i = 0; i < cells.length; i++){
			if(cells[i].parentNode){ cells[i].parentNode.classList.add('ms-empty-row'); }
		}
	}

	/* Group the "Products List" radios into labelled segments. */
	function buildSegments(){
		var radios = form.querySelectorAll('input[name="list_purchases"]'),
			i;

		if(!radios.length){ return; }

		radios[0].parentNode.classList.add('ms-segments');

		for(i = 0; i < radios.length; i++){
			var radio = radios[i],
				label = document.createElement('label'),
				node, next;

			label.className = 'ms-segment';
			radio.parentNode.insertBefore(label, radio);
			label.appendChild(radio);

			/* The text that follows the radio belongs to its label. */
			node = label.nextSibling;
			while(node && node.nodeType === 3){
				next = node.nextSibling;

				var value = node.nodeValue.replace(/\s+/g, ' ').trim();
				if(value){
					node.nodeValue = value;
					label.appendChild(node);
				}else{
					node.parentNode.removeChild(node);
				}

				node = next;
			}
		}
	}

	/* Group the buttons of every row and mark the destructive one. */
	function groupActions(){
		var cells = form.querySelectorAll('td.ms-sales-report-actions'),
			i, b, n;

		for(i = 0; i < cells.length; i++){
			var buttons = cells[i].querySelectorAll('input[type="button"]');
			if(!buttons.length){ continue; }

			var group = document.createElement('div');
			group.className = 'ms-actions';
			cells[i].insertBefore(group, buttons[0]);

			for(b = 0; b < buttons.length; b++){
				if((buttons[b].value || '').toLowerCase().indexOf('delete') !== -1){
					buttons[b].classList.add('ms-action-delete');
				}
				group.appendChild(buttons[b]);
			}

			/* Remove the whitespace left between the buttons. */
			for(n = cells[i].childNodes.length - 1; n >= 0; n--){
				if(cells[i].childNodes[n].nodeType === 3){ cells[i].removeChild(cells[i].childNodes[n]); }
			}
		}
	}

	function boot(){
		var table = wrapTable();

		if(table){
			labelCells(table);
			classifyCells(table);
			formatDates(table);
			badgeCurrencies(table);
			markEmptyRows(table);
		}

		buildSegments();
		groupActions();
	}

	if(document.readyState === 'loading'){
		document.addEventListener('DOMContentLoaded', boot);
	}else{
		boot();
	}
})();
