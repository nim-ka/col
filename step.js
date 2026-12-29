const { s16, atan2s } = require("./math.js")
const { WallCollisionData } = require("./surface.js")
const col = require("./collision.js")

function perform_ground_step(m) {
	let stepResult
	let intendedPos = new Float32Array(3)

	for (let i = 0; i < 4; i++) {
		intendedPos[0] = m.pos[0] + m.floor.normal.y * (m.vel[0] / 4)
		intendedPos[2] = m.pos[2] + m.floor.normal.y * (m.vel[2] / 4)
		intendedPos[1] = m.pos[1]

		stepResult = perform_ground_quarter_step(m, intendedPos)

		if (stepResult == Mario.GROUND_STEP_LEFT_GROUND || stepResult == Mario.GROUND_STEP_HIT_WALL_STOP_QSTEPS) {
			break
		}
	}

	if (stepResult == Mario.GROUND_STEP_HIT_WALL_CONTINUE_QSTEPS) {
		stepResult = Mario.GROUND_STEP_HIT_WALL
	}

	return stepResult
}

function perform_ground_quarter_step(m, nextPos) {
	let lowerWall = resolve_and_return_wall_collisions(nextPos, 30, 24)
	let upperWall = resolve_and_return_wall_collisions(nextPos, 60, 50)

	let { floor, height: floorHeight } = col.find_floor(nextPos[0], nextPos[1], nextPos[2])
	let { ceil, height: ceilHeight } = col.vec3f_find_ceil(nextPos, floorHeight)

	m.wall = upperWall

	if (nextPos[1] > floorHeight + 100) {
		if (nextPos[1] + 160 >= ceilHeight) {
			return Mario.GROUND_STEP_HIT_WALL_STOP_QSTEPS
		}

		m.pos[0] = nextPos[0]
		m.pos[1] = nextPos[1]
		m.pos[2] = nextPos[2]
		m.floor = floor
		m.floorHeight = floorHeight
		return Mario.GROUND_STEP_LEFT_GROUND
	}

	if (floorHeight + 160 >= ceilHeight) {
		return Mario.GROUND_STEP_HIT_WALL_STOP_QSTEPS
	}

	m.pos[0] = nextPos[0]
	m.pos[1] = floorHeight
	m.pos[2] = nextPos[2]
	m.floor = floor
	m.floorHeight = floorHeight

	if (upperWall != null) {
		let wallDYaw = s16(atan2s(upperWall.normal.z, upperWall.normal.x) - m.faceAngle[1])

		if (
			wallDYaw >= 0x2AAA && wallDYaw <= 0x5555 ||
			wallDYaw <= -0x2AAA && wallDYaw >= -0x5555) {
			return Mario.GROUND_STEP_NONE
		}

		return Mario.GROUND_STEP_HIT_WALL_CONTINUE_QSTEPS
	}

	return Mario.GROUND_STEP_NONE
}

function perform_air_step(m, stepArg) {
	let quarterStepResult
	let stepResult = Mario.AIR_STEP_NONE
	let intendedPos = new Float32Array(3)

	m.wall = null

	for (let i = 0; i < 4; i++) {
		intendedPos[0] = m.pos[0] + m.vel[0] / 4
		intendedPos[1] = m.pos[1] + m.vel[1] / 4
		intendedPos[2] = m.pos[2] + m.vel[2] / 4

		quarterStepResult = perform_air_quarter_step(m, intendedPos, stepArg)

		if (quarterStepResult != Mario.AIR_STEP_NONE) {
			stepResult = quarterStepResult
		}

		if (
			quarterStepResult == Mario.AIR_STEP_LANDED ||
			quarterStepResult == Mario.AIR_STEP_GRABBED_LEDGE ||
			quarterStepResult == Mario.AIR_STEP_GRABBED_CEILING ||
			quarterStepResult == Mario.AIR_STEP_HIT_LAVA_WALL) {
			break
		}
	}

	if (m.vel[1] >= 0) {
		m.peakHeight = m.pos[1]
	}

	if (m.action != Mario.ACT_FLYING) {
		m.apply_gravity()
	}

	return stepResult
}

function perform_air_quarter_step(m, intendedPos, stepArg) {
	let nextPos = intendedPos.slice()

	let upperWall = resolve_and_return_wall_collisions(nextPos, 150, 50)
	let lowerWall = resolve_and_return_wall_collisions(nextPos, 30, 50)

	let { floor, height: floorHeight } = col.find_floor(nextPos[0], nextPos[1], nextPos[2])
	let { ceil, height: ceilHeight } = col.vec3f_find_ceil(nextPos, floorHeight)

	m.wall = null

	if (floor == null) {
		if (nextPos[1] <= m.floorHeight) {
			m.pos[1] = m.floorHeight
			return Mario.AIR_STEP_LANDED
		}

		m.pos[1] = nextPos[1]
		return Mario.AIR_STEP_HIT_WALL
	}

	if (nextPos[1] <= floorHeight) {
		if (ceilHeight - floorHeight > 160) {
			m.pos[0] = nextPos[0]
			m.pos[2] = nextPos[2]
			m.floor = floor
			m.floorHeight = floorHeight
		}

		m.pos[1] = floorHeight
		return Mario.AIR_STEP_LANDED
	}

	if (nextPos[1] + 160 > ceilHeight) {
		if (m.vel[1] >= 0) {
			m.vel[1] = 0
			return Mario.AIR_STEP_NONE
		}

		if (nextPos[1] <= m.floorHeight) {
			m.pos[1] = m.floorHeight
			return Mario.AIR_STEP_LANDED
		}

		m.pos[1] = nextPos[1]
		return Mario.AIR_STEP_HIT_WALL
	}

	if ((stepArg & Mario.AIR_STEP_CHECK_LEDGE_GRAB) && upperWall == null && lowerWall != null) {
		if (mario.check_ledge_grab(lowerWall, intendedPos, nextPos)) {
			return Mario.AIR_STEP_GRABBED_LEDGE
		}

		m.pos[0] = nextPos[0]
		m.pos[1] = nextPos[1]
		m.pos[2] = nextPos[2]
		m.floor = floor
		m.floorHeight = floorHeight
		return Mario.AIR_STEP_NONE
	}

	m.pos[0] = nextPos[0]
	m.pos[1] = nextPos[1]
	m.pos[2] = nextPos[2]
	m.floor = floor
	m.floorHeight = floorHeight

	if (upperWall != null || lowerWall != null) {
		m.wall = upperWall ?? lowerWall
		let wallDYaw = s16(atan2s(m.wall.normal.z, m.wall.normal.x) - m.faceAngle[1])

		if (wallDYaw < -0x6000 || wallDYaw > 0x6000) {
			return Mario.AIR_STEP_HIT_WALL
		}
	}

	return Mario.AIR_STEP_NONE
}

function resolve_and_return_wall_collisions(pos, offset, radius) {
	let colData = new WallCollisionData(pos[0], pos[1], pos[2], offset, radius)
	let wall = null

	if (col.find_wall_collisions(colData)) {
		wall = colData.walls[colData.numWalls - 1]
	}

	pos[0] = colData.x
	pos[1] = colData.y
	pos[2] = colData.z

	return wall
}

module.exports = {
	perform_ground_step,
	perform_air_step,
}
