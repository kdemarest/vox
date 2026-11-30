Module.add('viewMaterial',function(){

let ViewMaterial = class {
	constructor(owner) {
		this.owner = owner;
		// The block a build (right click, js/body.js) places. The bar along the top that chose it
		// is gone (Ken, 30 Nov 2026: "not useful anymore"), so it is always dirt.
		this.buildMaterial = BlockType.DIRT;
		this.style = { opacity: false };
	}
};

return {
	ViewMaterial: ViewMaterial
}

});
