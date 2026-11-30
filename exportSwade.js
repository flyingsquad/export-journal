import {ExportSys} from "./exportSys.js";

export class ExportSwade extends ExportSys {
	
	constructor(ej) {
		super(ej);
	}

	writeData(item, arr) {
		let str = "";
		for (let  i = 0; i < arr.length; i++) {
			const elt = arr[i];
			if (item.system && item.system[elt[0]]) {
				if (str)
					str += ', ';
				let s = item.system[elt[0]];
				if (typeof s == 'string')
					s = s.replace('@str', 'Str');
				str += `<b>${elt[1]}:</b> ${s}`;
			}
		}
		if (str)
			this.writeItext(`<p class="itemdata">${str}</p>\n`);
	}

	systemFields = [
		['trapping', 'Trappings'],
		['price', 'Price'],
		['armor', 'Armor'],
		['damage', 'Damage'],
		['rank', 'Rank'],
		['range', 'Range'],
		['rof', 'RoF'],
		['ap', 'AP'],
		['parry', 'Parry'],
		['pp', 'Power Points'],
		['duration', 'Duration'],
		['arcane', 'Arcane'],
		['weight', 'Weight']
	];

	listItems(ej, actor, type, category, depth) {
		let items = [];
		for (let item of actor.items)
			if (item.type === type)
				items.push(item);

		if (items.length <= 0)
			return;
	
		items.sort(function(a, b) {
			return a.name.localeCompare(b.name);
		});
		
		if (this.ej.showDetails || this.ej.typeDetails.includes(type)) {
			ej.write(`<h${depth}>${category}</h${depth}>\n`);
			
			for (let i = 0; i < items.length; i++) {
				this.exportItem(items[i], depth);
			}
			return;
		}
		
		if (type == 'power') {
			let str = '';
			for (const pp in actor.system.powerPoints) {
				const maxPP = actor.system.powerPoints[pp].max;
				if (maxPP == 0)
					continue;
				if (str)
					str += ', ';
				if (pp == 'general')
					str += maxPP;
				else
					str += `${pp}: ${maxPP}`;
			}
			if (str)
				ej.write(`<p class="attributes"><b>Power Points:</b> ` + str + `</p>\n`);
		}

		let str = '';
		for (let i = 0; i < items.length; i++) {
			let it = items[i];
			if (str)
				str += '; ';
			if (type == 'power')
				str += "<b>" + ej.htmlEntities(it.name) + "</b>";
			else
				str += ej.htmlEntities(it.name);
			if (it.system.quantity && it.system.quantity > 1) {
				str += ` (x${it.system.quantity})`;
			}
			switch (type) {
			case 'skill':
				str += ' ' + this.showDie(it.system.die);
				break;
			case 'weapon': case 'power': case 'armor': case 'consumable': case 'gear': case 'shield':
			case 'action':
				let data = '';
				for (let  j = 0; j < this.systemFields.length; j++) {
					const elt = this.systemFields[j];
					if (it.system && it.system[elt[0]]) {
						if (data)
							data += '; ';
						data += `${elt[1]}: ${it.system[elt[0]]}`;
					}
				}
				const flags = this.getPrintFlags(it);
				if (flags) {
					if (data) data += '; ';
					data += flags;
				}
				if (data) {
					const strength = this.showDie(actor.system.attributes.strength.die);
					str += ' (' + data.replaceAll('@str', strength) + ')';
				}
				break;
			case 'hindrance':
				switch (it.system.severity) {
				case 'major':
					str += ' (Major)';
					break;
				case 'minor':
					str += ' (Minor)';
					break;
				case 'either':
					str += it.system.major ? ' (Major)' : ' (Minor)';
					break;
				}
				break;
			}
		}
		ej.write(`<p class="attributes"><b>${category}:</b> ` + str + `</p>\n`);
	}
	
	getPrintFlags(item) {
		let str = '';
		for (const pf of this.ej.printFlags) {
			if (pf.type == item.type) {
				let value = item.getFlag(pf.module, pf.flag);
				if (value != undefined) {
					value = value.replace(/(<([^>]+)>)/g, '')
					if (str)
						str += '; ';
					str += `${pf.flag}: ${value}`;
				}
			}
		}
		return str;
	}

	async getItemText(item, depth) {
		this.itemText = "";
		const header = `h${depth}`;
		if (item.name)
			this.writeItext(`<${header} id="${item._id}">` + this.ej.htmlEntities(item.name) + `</${header}>\n`);

		switch (item.type) {
		default:
			if (item.type == 'hindrance') {
				switch (item.system.severity) {
				case 'major':
					this.writeItext(`<p style="font-weight: bold">Major Hindrance</p>\n`);
					break;
				case 'minor':
					this.writeItext(`<p style="font-weight: bold">Minor Hindrance</p>\n`);
					break;
				case 'either':
					this.writeItext(`<p style="font-weight: bold">Major or Minor Hindrance</p>\n`);
					break;
				}
			} else if (item.type == 'skill') {
				if (item.system.attribute)
					this.writeItext(`<p><b>Attribute:</b> ${item.system.attribute.replace(/^./, char => char.toUpperCase())}</p>\n`);
			}
			const flags = this.getPrintFlags(item);
			if (flags) {
				this.writeItext(`<p>${flags}</p>\n`);
			}
			
			if (item.system.requirements && item.system.requirements.length > 0) {
				this.writeItext(`<p><b>Requirements:</b> `);
				let str = '';
				let combinator = '';
				for (const r of item.system.requirements) {
					if (combinator)
						str += combinator;
					if (r.combinator == 'and')
						combinator = ', ';
					else
						combinator = ` ${r.combinator} `;
					switch (r.type) {
					case 'other':
						str += r.label;
						break
					case 'rank':
						str += ['Novice', 'Seasoned', 'Veteran', 'Heroic'][r.value];
						break;
					case 'attribute':
						str += r.selector.replace(/^./, char => char.toUpperCase()) + ` d${r.value}+`;
						break;
					case 'skill':
						str += r.label + ` d${r.value}+`;
						break;
					case 'power':
						str += `<em>${r.label}</em>`;
						break;
					case 'wildCard':
						str += (r.value ? '' : 'not ') + "Wild Card";
						break;
					default:
						str += r.label;
						break;
					}
				}
				this.writeItext(str + `</p>`);
			}

			this.writeData(item, this.systemFields);
			if (item.system && item.system.description)
				this.writeItext(await this.ej.doReplacements(item.system.description));
			if (item.system?.grants?.length > 0) {
				let grants = [];
				for (let g of item.system.grants) {
					if (g.name)
						grants.push(g.name);
					else {
						let uuidParts = g.uuid.split('.');
						if (uuidParts.length == 5 && uuidParts[0] == 'Compendium') {
							const pack = game.packs.get(uuidParts[1] + '.' + uuidParts[2]);
							if (pack) {
								const item = pack.index.get(uuidParts[4]);
								if (item)
									grants.push(item.name);
							}
						}
					}
				}
				
				grants.sort(function(a, b) {
					return a.localeCompare(b);
				});
				
				this.writeItext(`<p class="itemdata"><b>Grants:</b> `);
				for (let i = 0; i < grants.length; i++) {
					if (i > 0)
						this.writeItext('; ');
					this.writeItext(await this.ej.doReplacements(grants[i]));
				}
				this.writeItext(`</p>\n`);
			}
			break;
		}

		return this.itemText;
	}

	async exportItem(item, depth) {
		this.write(await this.getItemText(item, depth));
	}

	showDie(die) {
		let txt = 'd' + die.sides;
		if (die.modifier > 0)
			txt += '+' + die.modifier;
		else if (die.modifier < 0)
			txt += die.modifier;
		return txt;
	}

	
	async exportActor(actor, depth) {
		// This provides a method for putting system-dependent information
		// in the actor name header.
		try {
			let headerInfoBefore = "";
			let headerInfoAfter = "";
			if (actor.system.wildcard)
				headerInfoBefore = '[WC] ';
				
			this.write(`<h${depth} id="${actor._id}">${headerInfoBefore}` + this.ej.htmlEntities(actor.name) + `${headerInfoAfter}</h${depth}>\n`);
			if (actor.img)
				this.write(`<p><img class="img charportrait" src="${actor.img}" alt="${actor.name}"></p>\n`);

			if (actor.system.details) {
				await this.subsection('Appearance', actor.system.details.appearance, depth+1);
				if (!this.ej.hideBio) {
					await this.subsection('Biography', actor.system.details?.biography.value, depth+1);
					await this.subsection('Goals', actor.system.details.goals, depth+1);
				}
				if (!this.ej.hideSecrets)
					await this.subsection('Notes', actor.system.details.notes, depth+1);
			}
			if (actor.type == 'npc' || actor.type == 'character') {
				if (actor.system.details.archetype)
					this.write(`<p class="attributes"><b>Archetype:</b> ${actor.system.details.archetype}</p>`);
				this.write(`<p class="attributes"><b>Rank:</b> ${actor.system.advances.rank}</p>`);
				this.listItems(this.ej, actor, 'ancestry', 'Ancestry', depth+1);
				this.write(`<p class="attributes"><b>Attributes:</b> Agility ${this.showDie(actor.system.attributes.agility.die)}, Smarts ${this.showDie(actor.system.attributes.smarts.die)}, Spirit ${this.showDie(actor.system.attributes.spirit.die)}, Strength ${this.showDie(actor.system.attributes.strength.die)}, Vigor ${this.showDie(actor.system.attributes.vigor.die)}</p>\n`);
				this.listItems(this.ej, actor, 'skill', 'Skills', depth+1);
				let stats = '<p class="attributes"><b>Pace:</b> ';
				if (actor.system.pace.ground)
					stats += actor.system.pace.ground;
				else
					stats += '--';
				let extraMovement = [];
				if (actor.system.pace.fly)
					extraMovement.push(`Fly: ${actor.system.pace.fly}`);
				if (actor.system.pace.burrow)
					extraMovement.push(`Burrow: ${actor.system.pace.burrow}`);
				if (actor.system.pace.swim)
					extraMovement.push(`Swim: ${actor.system.pace.swim}`);
				if (extraMovement.length > 0)
					stats += ` (${extraMovement.join(', ')})`;
				stats += `; <b>Parry:</b> ${actor.system.stats.parry.value}`;
				stats += `; <b>Toughness:</b> ${actor.system.stats.toughness.value}`;
				if (actor.system.stats.toughness.armor)
					stats += ` (${actor.system.stats.toughness.armor})`;
				if (actor.system.stats.size)
					stats += `; <b>Size:</b> ${actor.system.stats.size}`;
				stats += "</p>\n";
				this.write(stats);
				this.listItems(this.ej, actor, 'edge', 'Edges', depth+1);
				this.listItems(this.ej, actor, 'hindrance', 'Hindrances', depth+1);
				this.listItems(this.ej, actor, 'ability', 'Special Abilities', depth+1);
				this.listItems(this.ej, actor, 'power', 'Powers', depth+1);
				this.listItems(this.ej, actor, 'weapon', 'Weapons', depth+1);
				this.listItems(this.ej, actor, 'gear', 'Gear', depth+1);
				this.listItems(this.ej, actor, 'armor', 'Armor', depth+1);
				this.listItems(this.ej, actor, 'shield', 'Shield', depth+1);
				this.listItems(this.ej, actor, 'consumable', 'Consumables', depth+1);
				if (actor.system.advances?.list?.size > 0) {
					this.write(`<h${depth+1}>Advances</h${depth+1}>`);
					
					let advances = [];
					for (const advance of actor.system.advances.list)
						advances.push(advance);
					const types = ['New Edge', 'Raise one skill', 'Raise two skills', 'Raise Attribute', 'Decrease Hindrance'];
					advances.sort(function(a, b) {return a.sort - b.sort});
					const ranks = ['Novice', 'Seasoned', 'Veteran', 'Heroic', 'Legendary'];
					this.write(`<table>\n`);
					this.write(`<tr><td><b>Novice</b></td></tr>\n`);
					for (const a of advances) {
						const r = a.sort / 4;
						if (r == Math.floor(r) && r < ranks.length)
							this.write(`<tr><td><b>${ranks[r]}</b></td></tr>\n`);
						this.write(`<tr><td width="10%">${a.sort}</td><td width="30%">${types[a.type]}${a.planned?' (planned)':''}</td><td>${a.notes}</td></tr>\n`);
					}
					this.write(`</table>\n`);
				}
			} else if (actor.type === 'group') {
				if (actor.system.description)
					this.subsection('Description', actor.system.description, depth+1);
				if (actor.system.members && actor.system.members.size > 0) {
					this.write(`<h${depth+1}>Members</h${depth+1}>\n`);
					this.write('<ul>\n');
					for (let [key, m] of actor.system.members) {
						if (m && m.actor && m.actor.name)
							this.write(`<li>${await this.ej.doReplacements(m.actor.name)}</li>\n`);
					}
					this.write('</ul>\n');
				}
			} else if (actor.type === 'vehicle') {
				if (actor.system.description)
					this.subsection('Description', actor.system.description, depth+1);
				let stats = '<p class="attributes"><b>Top Speed:</b> ';
				stats += actor.system.topspeed.value + actor.system.topspeed.unit;
				stats += `; <b>Toughness:</b> ${actor.system.toughness.total}`;
				if (actor.system.toughness.armor)
					stats += ` (${actor.system.toughness.armor})`;
				stats += `; <b>Size:</b> ${actor.system.size}`;
				stats += "</p>\n";
				this.write(stats);
				this.listItems(this.ej, actor, 'edge', 'Edges', depth+1);
				this.listItems(this.ej, actor, 'hindrance', 'Hindrances', depth+1);
				this.listItems(this.ej, actor, 'ability', 'Special Abilities', depth+1);
				this.listItems(this.ej, actor, 'power', 'Powers', depth+1);
				this.listItems(this.ej, actor, 'weapon', 'Weapons', depth+1);
				this.listItems(this.ej, actor, 'gear', 'Gear', depth+1);
			}
		} catch (e) {
			console.log(e);
		}
	}
}
