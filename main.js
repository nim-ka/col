/* const */ fs = require("fs")
/* const */ repl = require("repl")

/* const */ math = require("./math.js")

/* const */ processCol = require("./process.js")
/* const */ col = require("./collision.js")

/* const */ Controller = require("./controller.js")
/* const */ Mario = require("./mario.js")
/* const */ action = require("./action.js")

/* const */ surf = require("./surface.js")
/* const */ step = require("./step.js")

processCol(fs.readFileSync("./bob/areas/1/collision.inc.c", "utf8")).flat().forEach((surf) => col.add(surf, false))

/* const */ controller = new Controller()
/* const */ mario = new Mario(controller)

class Coin {
	pos = new Float32Array(3)

	constructor() {
		this.reset()
	}

	reset() {
		this.pos[0] = -6000
		this.pos[1] = 768
		this.pos[2] = 1800
	}

	tick(mario) {
		let deltaX = math.f32(this.pos[0] - mario.pos[0])
		let deltaZ = math.f32(this.pos[2] - mario.pos[2])
		let squaredDist = math.f32(deltaX * deltaX + deltaZ * deltaZ)

		if (squaredDist < 90112) {
			let mult = math.f32(squaredDist / 6400)

			this.pos[0] += deltaX / mult
			this.pos[2] += deltaZ / mult

			let res = col.find_wall_collision(this.pos[0], this.pos[1], this.pos[2], 0, 50)

			this.pos[0] = res.x
			this.pos[1] = res.y
			this.pos[2] = res.z
		}
	}
}

/* const */ coin = new Coin()

/* let */ debug = process.argv[2] == "debug"

print = function(mario) {
	if (!debug) {
		return
	}

	console.log(
		Mario.getActionName(mario.action),
		mario.pos[0],
		mario.pos[1],
		mario.pos[2],
		mario.forwardVel,
		mario.faceAngle[1])
}

dist = function(mario) {
	return (mario.pos[0] - -6000) ** 2 + (mario.pos[2] - 3000) ** 2
}

/* let */ framesExecuted = 0

frame = function() {
	let res = action.execute_mario_action(mario)
	coin.tick(mario)
	framesExecuted++
	return res
}

maxang = function(a, b) {
	return math.s16(a - b) > 0 ? a : b
}

/* const */ inputs = [
	[ 0, (m, y) => y ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ Controller.B_BUTTON, (m) => m.faceAngle[1] ],
	[ Controller.A_BUTTON, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m) => m.faceAngle[1] ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m, _, y) => maxang(m.faceAngle[1] - 8192, y) ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
	[ 0, (m) => m.faceAngle[1] - 8192 ],
]

test = function(yaw1, yaw2) {
	const s1 = yaw1
	const s2 = yaw2

	const coin2X = -6480
	const coin2Z = 2200
	let gotCoin2 = false

	yaw1 = math.s16(yaw1)
	yaw2 = math.s16(yaw2)

	framesExecuted = 0

	coin = new Coin()

	mario = new Mario(controller)
	mario.action = Mario.ACT_IDLE
	mario.pos[0] = -6000
	mario.pos[1] = 768
	mario.pos[2] = 1400
	mario.forwardVel = 0
	mario.vel[1] = 0
	mario.faceAngle[1] = 32768

	print(mario)

	for (let input of inputs) {
		controller.reset()
		controller.setStick(127, 0)
		controller.setButtons(input[0])
		mario.set_int_yaw(input[1](mario, yaw1, yaw2))
		frame()
		print(mario)

		if ((mario.pos[0] - coin2X) * (mario.pos[0] - coin2X) + (mario.pos[2] - coin2Z) * (mario.pos[2] - coin2Z) < 137 * 137) {
			gotCoin2 = true
		}
	}

	if (!gotCoin2) {
		return false
	}

	return {
		s1, s2,
		yaw: mario.faceAngle[1],
		dist: Math.hypot(mario.pos[0] - -5548, mario.pos[2] - 1889.5)
	}
}

repl.start("> ")
