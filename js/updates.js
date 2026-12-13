Module.add('updates',function() {

	// Updates (Ken, 13 Dec 2026: "the AI commissioning a dungeon or a town will always need this kind of
	// capability"; and on its form, "remember the benefit to giving AI language forms or data forms that it is
	// already highly trained on"): MongoDB's query and update operators, a subset, over vox's tables' rows. A
	// filter picks rows (updateMany's filter), an update changes them (its update document). Anything outside the
	// subset throws, naming it, so a writer reaching for $elemMatch or $rename learns it isn't here.
	//
	// A filter: { field: value } (equal; on a list, the list holds it), { field: { $op: ... } }, $and, $or, $nor
	// at the top. Fields are dotted paths ('dress.must'). Operators: $eq $ne $in $nin $all $exists $gt $gte $lt
	// $lte $size $not. As MongoDB's: $ne and $nin on a list mean the list holds none of them.
	// An update: { $op: { path: value } }. Operators: $set, $unset, $inc, $push (a value, or { $each: [...] }),
	// $addToSet (likewise), $pull (a value, or a filter of operators on the item: { $in: [...] }). As MongoDB's,
	// $pull takes out every item that matches (a bench pulled from a hall's must takes all its benches).

	let FieldOps = [ '$eq', '$ne', '$in', '$nin', '$all', '$exists', '$gt', '$gte', '$lt', '$lte', '$size', '$not' ];
	let TopOps = [ '$and', '$or', '$nor' ];
	let UpdateOps = [ '$set', '$unset', '$inc', '$push', '$addToSet', '$pull' ];

	let isPlain = (v) => v !== null && typeof v == 'object' && !Array.isArray( v );
	let isOps = (v) => isPlain( v ) && Object.keys( v ).length > 0 && Object.keys( v ).every( k => k.startsWith('$') );
	let same = (a,b) => a === b || ( typeof a == 'object' && typeof b == 'object' && a !== null && b !== null && JSON.stringify( a ) == JSON.stringify( b ) );
	let get = (doc,path) => {
		let v = doc;
		for( let k of path.split('.') ) { if( v === null || typeof v != 'object' ) return undefined; v = v[k]; }
		return v;
	};
	// Equal, as MongoDB's: a list matches a value it holds, or a list the same as it.
	let equals = (v,x) => Array.isArray( v ) && !Array.isArray( x ) ? v.some( e => same( e, x ) ) : same( v, x );

	let fieldMatch = (v,cond,where) => {
		if( !isOps( cond ) ) {
			if( isPlain( cond ) && Object.keys( cond ).some( k => k.startsWith('$') ) ) throw new Error( where+': '+JSON.stringify( cond )+' mixes operators and fields (js/updates.js)' );
			return equals( v, cond );
		}
		for( let op in cond ) {
			let x = cond[op], list = () => { if( !Array.isArray( x ) ) throw new Error( where+': '+op+' takes a list, not '+JSON.stringify( x ) ); return x; };
			let ok;
			switch( op ) {
				case '$eq': ok = equals( v, x ); break;
				case '$ne': ok = !equals( v, x ); break;
				case '$in': ok = list().some( e => equals( v, e ) ); break;
				case '$nin': ok = !list().some( e => equals( v, e ) ); break;
				case '$all': ok = Array.isArray( v ) && list().every( e => v.some( y => same( y, e ) ) ); break;
				case '$exists': ok = ( v !== undefined ) == !!x; break;
				case '$gt': ok = typeof v == typeof x && v > x; break;
				case '$gte': ok = typeof v == typeof x && v >= x; break;
				case '$lt': ok = typeof v == typeof x && v < x; break;
				case '$lte': ok = typeof v == typeof x && v <= x; break;
				case '$size': ok = Array.isArray( v ) && v.length == x; break;
				case '$not': if( !isOps( x ) ) throw new Error( where+': $not takes operators, not '+JSON.stringify( x ) ); ok = !fieldMatch( v, x, where ); break;
				default: throw new Error( where+': '+op+' is no filter operator vox has; it has '+FieldOps.join(' ')+' (js/updates.js)' );
			}
			if( !ok ) return false;
		}
		return true;
	};

	// Whether doc matches the filter. where: who asks, for the errors.
	let matches = (doc,filter,where) => {
		if( !isPlain( filter ) ) throw new Error( where+': a filter is { field: value }, not '+JSON.stringify( filter )+' (js/updates.js)' );
		for( let k in filter ) {
			let f = filter[k];
			if( k.startsWith('$') ) {
				if( !TopOps.includes( k ) ) throw new Error( where+': '+k+' is no top operator vox has; it has '+TopOps.join(' ')+' (js/updates.js)' );
				if( !Array.isArray( f ) || !f.length ) throw new Error( where+': '+k+' takes a list of filters, not '+JSON.stringify( f ) );
				let each = f.map( g => matches( doc, g, where ) );
				if( k == '$and' ? !each.every( Boolean ) : k == '$or' ? !each.some( Boolean ) : each.some( Boolean ) ) return false;
			}
			else if( !fieldMatch( get( doc, k ), f, where+', '+k ) ) return false;
		}
		return true;
	};

	// The place a path names in doc: its parent object and last key, the objects on the way made (make).
	let slot = (doc,path,make,where) => {
		let keys = path.split('.'), o = doc;
		for( let k of keys.slice( 0, -1 ) ) {
			if( o[k] === undefined ) { if( !make ) return null; o[k] = {}; }
			if( !isPlain( o[k] ) ) throw new Error( where+': '+path+' runs through '+k+', which is '+JSON.stringify( o[k] )+', no object' );
			o = o[k];
		}
		return { o: o, k: keys[keys.length-1] };
	};
	let eachOf = (v) => isPlain( v ) && v.$each !== undefined ? ( Array.isArray( v.$each ) && Object.keys( v ).length == 1 ? v.$each : null ) : [ v ];

	// doc with the update applied: a copy, doc untouched. where: who asks, for the errors.
	let apply = (doc,update,where) => {
		if( !isPlain( update ) || !Object.keys( update ).length ) throw new Error( where+': an update is { $op: { path: value } }, not '+JSON.stringify( update )+' (js/updates.js)' );
		let out = structuredClone( doc );
		for( let op in update ) {
			if( !UpdateOps.includes( op ) ) throw new Error( where+': '+op+' is no update operator vox has; it has '+UpdateOps.join(' ')+' (js/updates.js)' );
			let fields = update[op];
			if( !isPlain( fields ) ) throw new Error( where+': '+op+' takes { path: value }, not '+JSON.stringify( fields ) );
			for( let path in fields ) {
				let v = fields[path], at = where+', '+op+' '+path;
				if( op == '$unset' ) { let s = slot( out, path, false, at ); if( s ) delete s.o[s.k]; continue; }
				let s = slot( out, path, true, at ), cur = s.o[s.k];
				if( op == '$set' ) s.o[s.k] = structuredClone( v );
				else if( op == '$inc' ) {
					if( typeof v != 'number' ) throw new Error( at+': $inc by '+JSON.stringify( v )+', no number' );
					if( cur !== undefined && typeof cur != 'number' ) throw new Error( at+': $inc on '+JSON.stringify( cur )+', no number' );
					s.o[s.k] = ( cur || 0 ) + v;
				}
				else if( op == '$push' || op == '$addToSet' ) {
					let items = eachOf( v );
					if( !items ) throw new Error( at+': { $each: [...] } and nothing else, not '+JSON.stringify( v ) );
					if( cur === undefined ) cur = s.o[s.k] = [];
					if( !Array.isArray( cur ) ) throw new Error( at+': '+op+' onto '+JSON.stringify( cur )+', no list' );
					for( let e of items ) if( op == '$push' || !cur.some( y => same( y, e ) ) ) cur.push( structuredClone( e ) );
				}
				else if( op == '$pull' ) {
					if( cur === undefined ) continue;
					if( !Array.isArray( cur ) ) throw new Error( at+': $pull from '+JSON.stringify( cur )+', no list' );
					s.o[s.k] = cur.filter( e => !( isOps( v ) ? fieldMatch( e, v, at ) : same( e, v ) ) );
				}
			}
		}
		return out;
	};

	return { Updates: { matches: matches, apply: apply, get: get, FieldOps: FieldOps, TopOps: TopOps, UpdateOps: UpdateOps } };
});
